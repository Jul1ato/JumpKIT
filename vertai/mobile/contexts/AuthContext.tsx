/**
 * Auth context — wraps the entire app and provides session state.
 *
 * Listens to Supabase auth state changes and exposes:
 * - session / user
 * - signInWithApple, signInWithGoogle, sendOtp, verifyOtp, signOut
 * - loading state
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import { supabase } from "../services/supabase";
import type { Session, User } from "@supabase/supabase-js";
import { GoogleSignin } from "@react-native-google-signin/google-signin";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signInWithApple: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  sendOtp: (email: string) => Promise<void>;
  verifyOtp: (email: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  requestDeletionCode: () => Promise<void>;
  deleteAccount: (verificationCode: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  loading: true,
  signInWithApple: async () => {},
  signInWithGoogle: async () => {},
  sendOtp: async () => {},
  verifyOtp: async () => {},
  signOut: async () => {},
  requestDeletionCode: async () => {},
  deleteAccount: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    GoogleSignin.configure({
      // Web client ID from Google Cloud Console (required for Supabase)
      webClientId:
        "936912216410-gnusfluorfs8icp1g5frjm79r3kb576f.apps.googleusercontent.com",
      iosClientId:
        "936912216410-gl9prbhlgr8sbff8s2bp4r35jt62o5pl.apps.googleusercontent.com",
    });

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth state changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInWithApple = async () => {
    if (Platform.OS !== "ios") {
      throw new Error("Apple Sign-In is only available on iOS");
    }

    const AppleAuthentication = await import("expo-apple-authentication");
    const crypto = await import("expo-crypto");

    const nonce = crypto.randomUUID();
    const hashedNonce = await crypto.digestStringAsync(
      crypto.CryptoDigestAlgorithm.SHA256,
      nonce
    );

    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      ],
      nonce: hashedNonce,
    });

    if (!credential.identityToken) {
      throw new Error("No identity token from Apple");
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: credential.identityToken,
      nonce,
    });

    if (error) throw error;
  };

  const signInWithGoogle = async () => {
    await GoogleSignin.hasPlayServices();
    const response = await GoogleSignin.signIn();

    if (!response.data?.idToken) {
      throw new Error("No ID token from Google");
    }

    const { error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: response.data.idToken,
    });

    if (error) throw error;
  };

  const sendOtp = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({ email });
    if (error) throw error;
  };

  const verifyOtp = async (email: string, code: string) => {
    const { error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email",
    });
    if (error) throw error;
  };

  const signOut = async () => {
    // Use local scope: clears the on-device session WITHOUT a network round-trip
    // to revoke it server-side. A slow/failed global revoke (or an already-
    // expired token) must never block logout — that previously threw and left
    // the user stuck inside the app. The local session is removed regardless,
    // which fires onAuthStateChange(SIGNED_OUT) and triggers the redirect.
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.warn("signOut error (continuing):", error.message);
  };

  const requestDeletionCode = async () => {
    const { requestDeletionCode: requestCodeApi } = await import("../services/api");
    await requestCodeApi();
  };

  const deleteAccount = async (verificationCode: string) => {
    const { deleteAccount: deleteAccountApi } = await import("../services/api");
    await deleteAccountApi(verificationCode);
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        signInWithApple,
        signInWithGoogle,
        sendOtp,
        verifyOtp,
        signOut,
        requestDeletionCode,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
