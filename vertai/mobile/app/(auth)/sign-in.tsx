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
import { supabase } from "@/services/supabase";
import Svg, { Path } from "react-native-svg";

type ResetStep = "none" | "email" | "code";

export default function SignInScreen() {
  const router = useRouter();
  const { signInWithApple, signInWithGoogle, signInWithEmail } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showEmail, setShowEmail] = useState(false);

  // Reset password state
  const [resetStep, setResetStep] = useState<ResetStep>("none");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const handleAppleSignIn = async () => {
    setLoading(true);
    try {
      await signInWithApple();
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
    } catch (err: any) {
      Alert.alert("Sign In Failed", err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSignIn = async () => {
    if (!email || !password) {
      Alert.alert("Missing Fields", "Please enter your email and password");
      return;
    }
    setLoading(true);
    try {
      await signInWithEmail(email.trim(), password);
      // Sign-in succeeded — root layout will handle navigation via session change
    } catch (err: any) {
      Alert.alert("Sign In Failed", err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetCode = async () => {
    if (!resetEmail) {
      Alert.alert("Enter Email", "Please enter your email address");
      return;
    }
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        resetEmail.trim()
      );
      if (error) throw error;
      setResetStep("code");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Something went wrong");
    } finally {
      setResetLoading(false);
    }
  };

  const handleVerifyAndReset = async () => {
    if (!resetCode || !newPassword) {
      Alert.alert("Missing Fields", "Please enter the code and new password");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Weak Password", "Password must be at least 6 characters");
      return;
    }
    setResetLoading(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email: resetEmail.trim(),
        token: resetCode.trim(),
        type: "recovery",
      });
      if (error) throw error;

      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateError) throw updateError;

      Alert.alert("Password Reset", "Your password has been updated.");
      setResetStep("none");
      setResetEmail("");
      setResetCode("");
      setNewPassword("");
    } catch (err: any) {
      Alert.alert("Error", err.message || "Invalid code or something went wrong");
    } finally {
      setResetLoading(false);
    }
  };

  const cancelReset = () => {
    setResetStep("none");
    setResetEmail("");
    setResetCode("");
    setNewPassword("");
  };

  // Reset password: enter email
  if (resetStep === "email") {
    return (
      <SafeAreaView style={styles.container}>
        <Pressable style={styles.backButton} onPress={cancelReset}>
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
          <View style={styles.titleSection}>
            <Text style={styles.title}>Reset Password</Text>
            <Text style={styles.subtitle}>
              Enter your email and we'll send you a code
            </Text>
          </View>
          <View style={styles.formSection}>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={colors.ink3}
              value={resetEmail}
              onChangeText={setResetEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              autoFocus
            />
            <Pressable
              style={styles.signInButton}
              onPress={handleSendResetCode}
              disabled={resetLoading}
            >
              {resetLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.signInButtonText}>SEND CODE</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Reset password: enter code + new password
  if (resetStep === "code") {
    return (
      <SafeAreaView style={styles.container}>
        <Pressable style={styles.backButton} onPress={cancelReset}>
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
          <View style={styles.titleSection}>
            <Text style={styles.title}>Enter Code</Text>
            <Text style={styles.subtitle}>
              Check your email for a reset code
            </Text>
          </View>
          <View style={styles.formSection}>
            <TextInput
              style={styles.input}
              placeholder="Reset code"
              placeholderTextColor={colors.ink3}
              value={resetCode}
              onChangeText={setResetCode}
              autoCapitalize="none"
              keyboardType="number-pad"
              autoFocus
            />
            <TextInput
              style={styles.input}
              placeholder="New password"
              placeholderTextColor={colors.ink3}
              value={newPassword}
              onChangeText={setNewPassword}
              secureTextEntry
            />
            <Pressable
              style={styles.signInButton}
              onPress={handleVerifyAndReset}
              disabled={resetLoading}
            >
              {resetLoading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.signInButtonText}>RESET PASSWORD</Text>
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Default: sign in screen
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
          <Text style={styles.title}>Welcome Back</Text>
          <Text style={styles.subtitle}>Sign in to continue your training</Text>
        </View>

        {/* Form section */}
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
                autoComplete="password"
              />
              <Pressable
                style={styles.forgotLink}
                onPress={() => {
                  setResetEmail(email);
                  setResetStep("email");
                }}
              >
                <Text style={styles.forgotText}>Forgot your password?</Text>
              </Pressable>

              <Pressable
                style={styles.signInButton}
                onPress={handleEmailSignIn}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.signInButtonText}>SIGN IN</Text>
                )}
              </Pressable>

              <Pressable onPress={() => setShowEmail(false)} style={styles.backToOptions}>
                <Text style={styles.backToOptionsText}>Other sign in options</Text>
              </Pressable>
            </>
          )}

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

  forgotLink: {
    alignSelf: "flex-end",
  },
  forgotText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.apex,
  },
  signInButton: {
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
  signInButtonText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#FFFFFF",
  },
});
