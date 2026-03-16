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
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { colors, fonts, spacing, radii } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/services/supabase";
import Svg, { Path } from "react-native-svg";

type ResetStep = "none" | "email" | "code";

export default function SignInScreen() {
  const router = useRouter();
  const { signInWithApple, signInWithEmail } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
          <View style={styles.centeredContent}>
            <View style={styles.brandSection}>
              <Text style={styles.brandName}>Reset Password</Text>
              <Text style={styles.tagline}>
                Enter your email and we'll send you a code
              </Text>
            </View>
            <View style={styles.emailForm}>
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
                style={styles.emailButton}
                onPress={handleSendResetCode}
                disabled={resetLoading}
              >
                {resetLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.emailButtonText}>SEND CODE</Text>
                )}
              </Pressable>
            </View>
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
          <View style={styles.centeredContent}>
            <View style={styles.brandSection}>
              <Text style={styles.brandName}>Enter Code</Text>
              <Text style={styles.tagline}>
                Check your email for a reset code
              </Text>
            </View>
            <View style={styles.emailForm}>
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
                style={styles.emailButton}
                onPress={handleVerifyAndReset}
                disabled={resetLoading}
              >
                {resetLoading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.emailButtonText}>RESET PASSWORD</Text>
                )}
              </Pressable>
            </View>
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
        {/* Brand + auth centered together */}
        <View style={styles.centeredContent}>
          <View style={styles.brandSection}>
            <Image
              source={require("@/assets/images/logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Text style={styles.brandName}>VertAI</Text>
            <Text style={styles.tagline}>Welcome back</Text>
          </View>

          <View style={styles.authSection}>
          {/* Apple Sign-In */}
          {Platform.OS === "ios" && (
            <Pressable
              style={styles.appleButton}
              onPress={handleAppleSignIn}
              disabled={loading}
            >
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="#FFFFFF">
                <Path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.09-.5-2.08-.48-3.24 0-1.44.62-2.2.44-3.06-.4C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
              </Svg>
              <Text style={styles.appleButtonText}>Sign in with Apple</Text>
            </Pressable>
          )}

          {/* Divider */}
          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Email form */}
          <View style={styles.emailForm}>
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
              style={styles.emailButton}
              onPress={handleEmailSignIn}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.emailButtonText}>SIGN IN</Text>
              )}
            </Pressable>
          </View>

          </View>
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
  centeredContent: {
    flex: 1,
    justifyContent: "center",
  },
  brandSection: {
    alignItems: "center",
    marginBottom: 40,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: 12,
  },
  brandName: {
    fontFamily: fonts.displayBold,
    fontSize: 42,
    color: colors.ink,
    letterSpacing: -1,
  },
  tagline: {
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink3,
    marginTop: 6,
    textAlign: "center",
  },
  authSection: {
    gap: 14,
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
  divider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
  emailForm: {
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
  emailButton: {
    alignItems: "center",
    justifyContent: "center",
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.apex,
    shadowColor: "rgba(240,78,0,1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  emailButtonText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: "#FFFFFF",
  },
  forgotLink: {
    alignSelf: "flex-end",
  },
  forgotText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.apex,
  },
});
