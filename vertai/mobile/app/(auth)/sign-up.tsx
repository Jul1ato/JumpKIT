import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
  Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useRouter } from "expo-router";
import { colors, fonts, spacing, radii } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import Svg, { Path } from "react-native-svg";

export default function SignUpScreen() {
  const router = useRouter();
  const { signUp, signInWithApple, signInWithGoogle } = useAuth();

  // If the user already has a session when this screen mounts (e.g. a persisted
  // Supabase session from a previous app use), navigate back immediately so the
  // onboarding useFocusEffect can start the paywall + generation flow.

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showEmail, setShowEmail] = useState(false);

  const handleSignUp = async () => {
    if (!email || !password) {
      Alert.alert("Missing Fields", "Please enter your email and password");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Weak Password", "Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    try {
      await signUp(email.trim(), password, name.trim());
      // Session is created immediately — go back to onboarding to resume build
      router.back();
    } catch (err: any) {
      const msg = err.message || "Something went wrong";
      if (msg.toLowerCase().includes("already") || msg.toLowerCase().includes("exists")) {
        Alert.alert(
          "Account Exists",
          "An account with this email already exists. Please sign in instead.",
          [
            { text: "Sign In", onPress: () => router.replace("/(auth)/sign-in") },
            { text: "Cancel", style: "cancel" },
          ]
        );
      } else {
        Alert.alert("Sign Up Failed", msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithApple();
      router.back();
    } catch (err: any) {
      if (err.code !== "ERR_REQUEST_CANCELED") {
        Alert.alert("Sign In Failed", err.message || "Something went wrong");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithGoogle();
      router.back();
    } catch (err: any) {
      Alert.alert("Sign Up Failed", err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Back button */}
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path
            d="M15 18l-6-6 6-6"
            stroke={colors.ink2}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>

      <KeyboardAvoidingView
        style={styles.inner}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {/* Title section */}
        <View style={styles.titleSection}>
          <Text style={styles.title}>Save your plan</Text>
          <Text style={styles.subtitle}>
            Sign up to keep your progress.
          </Text>
        </View>

        {/* Auth options */}
        <View style={styles.formSection}>
          {!showEmail ? (
            <>
              {Platform.OS === "ios" && (
                <Pressable
                  style={styles.appleButton}
                  onPress={handleAppleSignIn}
                  disabled={loading}
                >
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="#FFFFFF">
                    <Path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
                  </Svg>
                  <Text style={styles.appleButtonText}>Continue with Apple</Text>
                </Pressable>
              )}

              <Pressable
                style={styles.googleButton}
                onPress={handleGoogleSignIn}
                disabled={loading}
              >
                <Svg width={20} height={20} viewBox="0 0 24 24">
                  <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
                  <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </Svg>
                <Text style={styles.googleButtonText}>Continue with Google</Text>
              </Pressable>

              <Pressable
                style={styles.emailButton}
                onPress={() => setShowEmail(true)}
              >
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" stroke={colors.ink2} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d="M22 6l-10 7L2 6" stroke={colors.ink2} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <Text style={styles.emailButtonText}>Continue with email</Text>
              </Pressable>
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                placeholder="Name (optional)"
                placeholderTextColor={colors.ink3}
                value={name}
                onChangeText={setName}
                autoCapitalize="words"
                autoComplete="name"
              />
              <TextInput
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={colors.ink3}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
              />
              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={colors.ink3}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete="new-password"
              />

              <Pressable
                style={styles.signUpButton}
                onPress={handleSignUp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.signUpButtonText}>CREATE ACCOUNT</Text>
                )}
              </Pressable>

              <Pressable onPress={() => setShowEmail(false)} style={styles.backToOptions}>
                <Text style={styles.backToOptionsText}>Other sign up options</Text>
              </Pressable>
            </>
          )}

          <Text style={styles.termsText}>
            By signing up, you agree to our{" "}
            <Text style={styles.termsLink} onPress={() => router.push("/terms")}>
              Terms
            </Text>{" "}
            and{" "}
            <Text style={styles.termsLink} onPress={() => router.push("/privacy")}>
              Privacy Policy
            </Text>
          </Text>

          <Pressable style={styles.switchLink} onPress={() => router.replace("/(auth)/sign-in")}>
            <Text style={styles.switchText}>
              Already have an account?{" "}
              <Text style={styles.switchTextBold}>Sign in</Text>
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  backButton: {
    position: "absolute",
    top: 56,
    left: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 28,
  },
  titleSection: {
    alignItems: "center",
    paddingTop: 100,
    marginBottom: 32,
  },
  title: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    color: colors.ink,
    letterSpacing: -1,
    marginBottom: 8,
  },
  subtitle: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink3,
    textAlign: "center",
  },
  formSection: {
    flex: 1,
    justifyContent: "center",
    gap: 12,
  },
  input: {
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
  },
  signUpButton: {
    alignItems: "center",
    justifyContent: "center",
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.apex,
    marginTop: 4,
    shadowColor: "rgba(240,78,0,1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  signUpButtonText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#FFFFFF",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
  },
  appleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#000000",
    height: 56,
    borderRadius: 16,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  appleButtonText: {
    fontFamily: fonts.display700,
    fontSize: 17,
    color: "#FFFFFF",
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    height: 56,
    borderRadius: 16,
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  googleButtonText: {
    fontFamily: fonts.display700,
    fontSize: 17,
    color: colors.ink,
  },
  emailButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    height: 56,
    borderRadius: 16,
    gap: 10,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  emailButtonText: {
    fontFamily: fonts.display700,
    fontSize: 17,
    color: colors.ink,
  },
  backToOptions: {
    alignItems: "center",
    paddingVertical: 8,
  },
  backToOptionsText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.ink3,
  },
  switchLink: {
    alignItems: "center",
    paddingVertical: 8,
  },
  switchText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
  },
  switchTextBold: {
    fontFamily: fonts.bodySemiBold,
    color: colors.apex,
    textDecorationLine: "underline",
  },
  termsText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink3,
    textAlign: "center",
    lineHeight: 18,
    marginTop: 8,
  },
  termsLink: {
    color: colors.apex,
    textDecorationLine: "underline",
  },
});
