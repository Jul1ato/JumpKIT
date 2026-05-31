import React, { useEffect, useRef, useState } from "react";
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
import type { TextInput as TextInputType } from "react-native";
import { useRouter } from "expo-router";
import { colors, fonts, spacing, radii } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import Svg, { Path } from "react-native-svg";

type Step = "options" | "email" | "otp";

const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type ErrorMessage = { title: string; body: string };

function classifyOtpSendError(err: unknown): ErrorMessage {
  const raw = (err as { message?: string })?.message || "";
  if (__DEV__) console.warn("[OTP send] error:", raw);
  const msg = raw.toLowerCase();

  if (msg.includes("rate") || msg.includes("limit") || msg.includes("too many") || msg.includes("60 seconds")) {
    return { title: "Too many attempts", body: "Wait a minute before requesting another code." };
  }
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("connection") || msg.includes("timeout")) {
    return { title: "No connection", body: "Check your internet connection and try again." };
  }
  if (msg.includes("invalid") || msg.includes("validate")) {
    return { title: "Invalid email", body: "Please check the spelling of your email address." };
  }
  if (msg.includes("sending") || msg.includes("smtp") || msg.includes("deliver") || msg.includes("email")) {
    return {
      title: "Couldn't send the code",
      body: "We couldn't deliver an email to that address right now. Try a different address, or sign in with Apple or Google instead.",
    };
  }
  if (msg.includes("signup") || msg.includes("disabled") || msg.includes("not allowed")) {
    return {
      title: "Email sign-in unavailable",
      body: "Email sign-in is temporarily unavailable. Please use Apple or Google sign-in instead.",
    };
  }
  return {
    title: "Couldn't send the code",
    body: "Something went wrong on our end. Please try again, or use Apple or Google sign-in instead.",
  };
}

function classifyOtpVerifyError(err: unknown): ErrorMessage {
  const raw = (err as { message?: string })?.message || "";
  if (__DEV__) console.warn("[OTP verify] error:", raw);
  const msg = raw.toLowerCase();

  if (msg.includes("expired")) {
    return {
      title: "Code expired",
      body: __DEV__
        ? `Raw: "${raw}". Use the code from the MOST RECENT email and try within 1 hour of receiving it.`
        : "Your code has expired. Tap \"Resend code\" to get a new one.",
    };
  }
  if (msg.includes("rate") || msg.includes("limit") || msg.includes("too many")) {
    return { title: "Too many attempts", body: "Please wait a minute before trying again." };
  }
  if (msg.includes("network") || msg.includes("fetch") || msg.includes("connection") || msg.includes("timeout")) {
    return { title: "No connection", body: "Check your internet connection and try again." };
  }
  return {
    title: "Invalid code",
    body: __DEV__
      ? `Raw error: "${raw}". Double-check the 6-digit code from your most recent email.`
      : "Double-check the 6-digit code from your email and try again.",
  };
}

export default function SignInScreen() {
  const router = useRouter();
  const { signInWithApple, signInWithGoogle, sendOtp, verifyOtp } = useAuth();

  const [step, setStep] = useState<Step>("options");
  const [email, setEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const emailRef = useRef<TextInputType>(null);
  const otpRef = useRef<TextInputType>(null);

  // Tick down the resend cooldown every second while active
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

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

  const handleSendOtp = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      Alert.alert("Enter your email", "Please enter your email address to continue.");
      return;
    }
    if (!EMAIL_REGEX.test(trimmed)) {
      Alert.alert(
        "Check your email",
        "That doesn't look like a valid email address. Please double-check and try again.",
      );
      return;
    }
    setLoading(true);
    try {
      await sendOtp(trimmed);
      setStep("otp");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      const { title, body } = classifyOtpSendError(err);
      Alert.alert(title, body);
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0) return;
    setLoading(true);
    try {
      await sendOtp(email.trim().toLowerCase());
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      Alert.alert("Code sent", "A new code has been sent to your email.");
    } catch (err) {
      const { title, body } = classifyOtpSendError(err);
      Alert.alert(title, body);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const code = otpCode.trim();
    if (!code) {
      Alert.alert("Enter the code", "Please enter the 6-digit code sent to your email.");
      return;
    }
    if (code.length < 6) {
      Alert.alert("Code incomplete", "Please enter all 6 digits of the code.");
      return;
    }
    setLoading(true);
    try {
      await verifyOtp(email.trim().toLowerCase(), code);
      // Session is created — root layout handles navigation via onAuthStateChange
    } catch (err) {
      const { title, body } = classifyOtpVerifyError(err);
      Alert.alert(title, body, [
        { text: "OK", onPress: () => setTimeout(() => otpRef.current?.focus(), 100) },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Refocus the correct input when switching steps
  useEffect(() => {
    if (step === "otp") {
      setTimeout(() => otpRef.current?.focus(), 100);
    } else if (step === "email") {
      setTimeout(() => emailRef.current?.focus(), 100);
    }
  }, [step]);

  const handleBack = () => {
    if (step === "otp") {
      setStep("email");
      setOtpCode("");
      return;
    }
    if (step === "email") {
      setStep("options");
      return;
    }
    router.back();
  };

  // OTP verification step
  if (step === "otp") {
    return (
      <SafeAreaView style={styles.container}>
        <Pressable style={styles.backButton} onPress={handleBack}>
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
            <Text style={styles.title}>Check your email</Text>
            <Text style={styles.subtitle}>
              Enter the 6-digit code sent to {email.trim()}
            </Text>
          </View>
          <View style={styles.formSection}>
            <TextInput
              key="otp-input"
              ref={otpRef}
              style={styles.input}
              placeholder="6-digit code"
              placeholderTextColor={colors.ink3}
              value={otpCode}
              onChangeText={setOtpCode}
              keyboardType="number-pad"
              inputMode="numeric"
              textContentType="oneTimeCode"
              maxLength={6}
              autoFocus
            />
            <Pressable
              style={styles.signInButton}
              onPress={handleVerifyOtp}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.signInButtonText}>VERIFY</Text>
              )}
            </Pressable>
            <Pressable
              onPress={handleResendOtp}
              style={styles.backToOptions}
              disabled={resendCooldown > 0 || loading}
            >
              <Text style={styles.backToOptionsText}>
                {resendCooldown > 0
                  ? `Resend code in ${resendCooldown}s`
                  : "Resend code"}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Default options + email entry
  return (
    <SafeAreaView style={styles.container}>
      <Pressable style={styles.backButton} onPress={handleBack}>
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
          <Text style={styles.title}>Welcome</Text>
          <Text style={styles.subtitle}>Sign in or create an account</Text>
        </View>

        <View style={styles.formSection}>
          {step === "options" ? (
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
                onPress={() => setStep("email")}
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
                key="email-input"
                ref={emailRef}
                style={styles.input}
                placeholder="Email"
                placeholderTextColor={colors.ink3}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                inputMode="email"
                autoComplete="email"
                autoFocus
              />
              <Pressable
                style={styles.signInButton}
                onPress={handleSendOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.signInButtonText}>CONTINUE</Text>
                )}
              </Pressable>

              <Pressable
                onPress={() => setStep("options")}
                style={styles.backToOptions}
              >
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
