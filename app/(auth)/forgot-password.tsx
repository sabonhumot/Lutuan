import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useAuth } from "@/contexts/AuthContext";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

// We import the shared COLORS theme
import { COLORS } from "@/constants/theme";

export default function ForgotPasswordScreen() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [focused, setFocused] = useState(false);

  async function handleReset() {
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setError(null);
    setLoading(true);
    const { error: resetError } = await resetPassword(email.trim());
    setLoading(false);
    if (resetError) {
      setError(resetError);
    } else {
      setSent(true);
    }
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <LinearGradient
        colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.orbTop} />
      <View style={styles.orbBottom} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoid}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back Button */}
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={20} color={COLORS.textSecondary} />
          </TouchableOpacity>

          {/* Icon */}
          <View style={styles.iconContainer}>
            <LinearGradient
              colors={["rgba(140, 88, 53, 0.2)", "rgba(140, 88, 53, 0.05)"]}
              style={styles.iconGradient}
            >
              <Ionicons name="mail" size={36} color={COLORS.primaryLight} />
            </LinearGradient>
          </View>

          <Text style={styles.title}>Forgot Password?</Text>
          <Text style={styles.subtitle}>
            {"No worries! Enter your email and we'll send you a reset link."}
          </Text>

          <View style={styles.card}>
            {!sent ? (
              <>
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Email address</Text>
                  <View style={[styles.inputWrapper, focused && styles.inputWrapperFocused, error && styles.inputWrapperError]}>
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color={focused ? COLORS.primaryLight : COLORS.textMuted}
                      style={styles.inputIcon}
                    />
                    <TextInput
                      style={styles.input}
                      placeholder="you@example.com"
                      placeholderTextColor={COLORS.textMuted}
                      value={email}
                      onChangeText={(v) => { setEmail(v); setError(null); }}
                      autoCapitalize="none"
                      keyboardType="email-address"
                      autoComplete="email"
                      onFocus={() => setFocused(true)}
                      onBlur={() => setFocused(false)}
                    />
                  </View>
                  {error && <Text style={styles.fieldError}>{error}</Text>}
                </View>

                <TouchableOpacity
                  style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
                  onPress={handleReset}
                  disabled={loading}
                  activeOpacity={0.85}
                >
                  <LinearGradient
                    colors={[COLORS.primary, COLORS.primaryLight]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.gradientButton}
                  >
                    {loading ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Text style={styles.primaryButtonText}>Send Reset Link</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>
              </>
            ) : (
              /* Success State */
              <View style={styles.successContainer}>
                <View style={styles.successIcon}>
                  <Ionicons name="checkmark-circle" size={48} color={COLORS.success} />
                </View>
                <Text style={styles.successTitle}>Email sent!</Text>
                <Text style={styles.successText}>
                  Check your inbox at{" "}
                  <Text style={styles.emailHighlight}>{email}</Text>
                  {" "}for a link to reset your password.
                </Text>
                <Text style={styles.successNote}>
                  {"Didn't receive it? Check your spam folder or try again."}
                </Text>
                <TouchableOpacity onPress={() => setSent(false)} style={styles.retryButton}>
                  <Text style={styles.retryText}>Try another email</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Back to Login */}
          <TouchableOpacity
            onPress={() => router.replace("/(auth)/login")}
            style={styles.backToLogin}
          >
            <Ionicons name="arrow-back" size={14} color={COLORS.primaryLight} />
            <Text style={styles.backToLoginText}>Back to Sign In</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  orbTop: {
    position: "absolute", top: -120, right: -80,
    width: 300, height: 300, borderRadius: 150,
    backgroundColor: "rgba(140, 88, 53, 0.12)",
  },
  orbBottom: {
    position: "absolute", bottom: -100, left: -60,
    width: 250, height: 250, borderRadius: 125,
    backgroundColor: "rgba(176, 124, 87, 0.08)",
  },
  keyboardAvoid: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 60 },
  backButton: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    alignItems: "center", justifyContent: "center",
    marginBottom: 40,
  },
  iconContainer: { alignItems: "center", marginBottom: 24 },
  iconGradient: {
    width: 80, height: 80, borderRadius: 24,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.25)",
  },
  title: { fontSize: 26, fontWeight: "800", color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 32, lineHeight: 22 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 24,
    borderWidth: 1, borderColor: COLORS.surfaceBorder, padding: 24,
  },
  fieldGroup: { marginBottom: 16 },
  fieldError: { fontSize: 12, color: COLORS.error, marginTop: 4 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textSecondary, marginBottom: 8 },
  inputWrapper: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: COLORS.inputBg, borderRadius: 12,
    borderWidth: 1, borderColor: COLORS.inputBorder,
    paddingHorizontal: 14, height: 50,
  },
  inputWrapperFocused: { borderColor: COLORS.primary, backgroundColor: "rgba(140, 88, 53, 0.08)" },
  inputWrapperError: { borderColor: COLORS.error },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15, paddingVertical: 0 },
  primaryButton: { borderRadius: 14, overflow: "hidden" },
  primaryButtonDisabled: { opacity: 0.6 },
  gradientButton: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
  successContainer: { alignItems: "center", paddingVertical: 8 },
  successIcon: { marginBottom: 16 },
  successTitle: { fontSize: 20, fontWeight: "700", color: COLORS.text, marginBottom: 12 },
  successText: { fontSize: 14, color: COLORS.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 16 },
  emailHighlight: { color: COLORS.primaryLight, fontWeight: "600" },
  successNote: { fontSize: 12, color: COLORS.textMuted, textAlign: "center", marginBottom: 20 },
  retryButton: { paddingVertical: 10, paddingHorizontal: 20 },
  retryText: { color: COLORS.primaryLight, fontSize: 14, fontWeight: "600" },
  backToLogin: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 6, marginTop: 24,
  },
  backToLoginText: { color: COLORS.primaryLight, fontSize: 14, fontWeight: "500" },
});
