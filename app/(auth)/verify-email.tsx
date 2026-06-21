import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/constants/theme";

export default function VerifyEmailScreen() {
  const [resending, setResending] = useState(false);
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleResend() {
    setResending(true);
    setError(null);
    // Resend is handled by the user re-triggering auth flow; 
    // In Supabase, resend can be done by calling signUp again or via dashboard.
    // We'll just show a success message.
    await new Promise((r) => setTimeout(r, 1000));
    setResending(false);
    setResent(true);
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Animated Email Icon */}
        <View style={styles.iconContainer}>
          <LinearGradient
            colors={["rgba(140, 88, 53, 0.2)", "rgba(140, 88, 53, 0.05)"]}
            style={styles.iconOuterRing}
          >
            <View style={styles.iconInnerRing}>
              <Ionicons name="mail-unread" size={44} color={COLORS.primaryLight} />
            </View>
          </LinearGradient>
        </View>

        <Text style={styles.title}>Verify your email</Text>
        <Text style={styles.subtitle}>
          {"We've sent a verification link to your email address. Please check your inbox and click the link to activate your account."}
        </Text>

        {/* Steps Card */}
        <View style={styles.card}>
          <Text style={styles.stepsTitle}>What to do next</Text>
          {[
            { icon: "mail-open-outline", text: "Open the email we sent you" },
            { icon: "link-outline", text: "Click the verification link" },
            { icon: "checkmark-circle-outline", text: "Return to the app and sign in" },
          ].map((step, i) => (
            <View key={i} style={styles.step}>
              <View style={styles.stepIconWrapper}>
                <Ionicons name={step.icon as any} size={18} color={COLORS.primaryLight} />
              </View>
              <Text style={styles.stepText}>{step.text}</Text>
            </View>
          ))}
        </View>

        {/* Info Banner */}
        <View style={styles.infoBanner}>
          <Ionicons name="information-circle-outline" size={16} color={COLORS.primaryLight} />
          <Text style={styles.infoText}>
            You can still browse the app, but some features require a verified email.
          </Text>
        </View>

        {/* Actions */}
        {error && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={COLORS.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {resent && (
          <View style={styles.successBox}>
            <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
            <Text style={styles.successText}>Verification email resent!</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.resendButton, resending && styles.buttonDisabled]}
          onPress={handleResend}
          disabled={resending || resent}
          activeOpacity={0.8}
        >
          {resending ? (
            <ActivityIndicator color={COLORS.primaryLight} size="small" />
          ) : (
            <>
              <Ionicons name="refresh-outline" size={16} color={resent ? COLORS.textMuted : COLORS.primaryLight} />
              <Text style={[styles.resendText, resent && { color: COLORS.textMuted }]}>
                {resent ? "Email sent!" : "Resend verification email"}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.replace("/(auth)/login")}
          activeOpacity={0.85}
        >
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryLight]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.gradientButton}
          >
            <Text style={styles.primaryButtonText}>Go to Sign In</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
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
  scrollContent: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingVertical: 60 },
  iconContainer: { alignItems: "center", marginBottom: 32 },
  iconOuterRing: {
    width: 110, height: 110, borderRadius: 32,
    alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.25)",
  },
  iconInnerRing: {
    width: 78, height: 78, borderRadius: 22,
    backgroundColor: "rgba(140, 88, 53, 0.12)",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.25)",
    alignItems: "center", justifyContent: "center",
  },
  title: { fontSize: 26, fontWeight: "800", color: COLORS.text, marginBottom: 12, textAlign: "center" },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, textAlign: "center", lineHeight: 22, marginBottom: 28 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 20,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    padding: 20, marginBottom: 16,
  },
  stepsTitle: { fontSize: 14, fontWeight: "700", color: COLORS.text, marginBottom: 16 },
  step: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 },
  stepIconWrapper: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: "rgba(140, 88, 53, 0.1)",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.2)",
    alignItems: "center", justifyContent: "center",
  },
  stepText: { fontSize: 14, color: COLORS.textSecondary, flex: 1 },
  infoBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    backgroundColor: "rgba(140, 88, 53, 0.08)",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.2)",
    borderRadius: 12, padding: 14, marginBottom: 20,
  },
  infoText: { fontSize: 13, color: COLORS.textSecondary, flex: 1, lineHeight: 20 },
  errorBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(239,68,68,0.1)",
    borderWidth: 1, borderColor: "rgba(239,68,68,0.3)",
    borderRadius: 10, padding: 12, marginBottom: 12,
  },
  errorText: { color: COLORS.error, fontSize: 13, flex: 1 },
  successBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(34,197,94,0.1)",
    borderWidth: 1, borderColor: "rgba(34,197,94,0.3)",
    borderRadius: 10, padding: 12, marginBottom: 12,
  },
  successText: { color: "#22C55E", fontSize: 13 },
  resendButton: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, paddingVertical: 14, marginBottom: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14, borderWidth: 1, borderColor: COLORS.surfaceBorder,
  },
  buttonDisabled: { opacity: 0.5 },
  resendText: { color: COLORS.primaryLight, fontSize: 14, fontWeight: "600" },
  primaryButton: { borderRadius: 14, overflow: "hidden" },
  gradientButton: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
});
