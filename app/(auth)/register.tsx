import React, { useState, useCallback } from "react";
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
  Image,
} from "react-native";
import { Link, router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useAuth } from "@/contexts/AuthContext";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { supabase } from "@/lib/supabase";
import { COLORS } from "@/constants/theme";

type FieldKey = "firstName" | "lastName" | "username" | "email" | "password" | "confirmPassword";

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | "taken" | "available">("idle");
  const [usernameTimer, setUsernameTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const checkUsername = useCallback((value: string) => {
    if (usernameTimer) clearTimeout(usernameTimer);
    if (!value || value.length < 3) {
      setUsernameStatus("idle");
      return;
    }
    setUsernameStatus("checking");
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", value.toLowerCase())
        .maybeSingle();
      setUsernameStatus(data ? "taken" : "available");
    }, 500);
    setUsernameTimer(timer);
  }, [usernameTimer]);

  function handleUsernameChange(val: string) {
    const clean = val.toLowerCase().replace(/[^a-z0-9_]/g, "");
    setUsername(clean);
    checkUsername(clean);
  }

  async function handleRegister() {
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = "First name is required.";
    if (!username.trim()) errors.username = "Username is required.";
    else if (username.length < 3) errors.username = "Username must be at least 3 characters.";
    else if (usernameStatus === "taken") errors.username = "That username is already taken.";
    if (!email.trim()) errors.email = "Email is required.";
    if (!password) errors.password = "Password is required.";
    else if (password.length < 8) errors.password = "Password must be at least 8 characters.";
    if (!confirmPassword) errors.confirmPassword = "Please confirm your password.";
    else if (password !== confirmPassword) errors.confirmPassword = "Passwords don't match.";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(null);
      return;
    }
    setFieldErrors({});
    setError(null);
    setLoading(true);
    const { error: signUpError } = await signUp(email.trim(), password, firstName.trim(), lastName.trim(), username.trim());
    setLoading(false);
    if (signUpError) {
      setError(signUpError);
    } else {
      router.replace("/(auth)/verify-email");
    }
  }

  const getUsernameIcon = () => {
    if (usernameStatus === "checking") return <ActivityIndicator size="small" color={COLORS.primaryLight} />;
    if (usernameStatus === "taken") return <Ionicons name="close-circle" size={18} color={COLORS.error} />;
    if (usernameStatus === "available") return <Ionicons name="checkmark-circle" size={18} color={COLORS.success} />;
    return null;
  };

  const inputStyle = (field: FieldKey) => [
    styles.inputWrapper,
    focusedField === field && styles.inputWrapperFocused,
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {/* Background gradient */}
      <LinearGradient
        colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Decorative warm orbs */}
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
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <Image
              source={require("../../assets/images/Lutuan.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <View style={styles.titleSection}>
            <Text style={styles.title}>Create account</Text>
            <Text style={styles.subtitle}>Join Lutuan and start sharing recipes</Text>
          </View>

          <View style={styles.card}>
            {/* First Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>First Name</Text>
              <View style={[inputStyle("firstName"), fieldErrors.firstName && styles.inputWrapperError]}>
                <Ionicons name="person-outline" size={18} color={focusedField === "firstName" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Juan"
                  placeholderTextColor={COLORS.textMuted}
                  value={firstName}
                  onChangeText={(v) => { setFirstName(v); setFieldErrors((p) => { const n = { ...p }; delete n.firstName; return n; }); }}
                  autoCapitalize="words"
                  autoComplete="given-name"
                  onFocus={() => setFocusedField("firstName")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
              {fieldErrors.firstName && <Text style={styles.fieldError}>{fieldErrors.firstName}</Text>}
            </View>

            {/* Last Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Last Name</Text>
              <View style={inputStyle("lastName")}>
                <Ionicons name="person-outline" size={18} color={focusedField === "lastName" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Dela Cruz"
                  placeholderTextColor={COLORS.textMuted}
                  value={lastName}
                  onChangeText={setLastName}
                  autoCapitalize="words"
                  autoComplete="family-name"
                  onFocus={() => setFocusedField("lastName")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            {/* Username */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Username</Text>
              <View style={[inputStyle("username"), fieldErrors.username && styles.inputWrapperError]}>
                <Text style={styles.atSymbol}>@</Text>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="juandelacruz"
                  placeholderTextColor={COLORS.textMuted}
                  value={username}
                  onChangeText={(v) => { handleUsernameChange(v); setFieldErrors((p) => { const n = { ...p }; delete n.username; return n; }); }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => setFocusedField("username")}
                  onBlur={() => setFocusedField(null)}
                />
                <View style={styles.usernameStatus}>{getUsernameIcon()}</View>
              </View>
              {fieldErrors.username && <Text style={styles.fieldError}>{fieldErrors.username}</Text>}
              {!fieldErrors.username && usernameStatus === "taken" && (
                <Text style={styles.fieldError}>Username already taken</Text>
              )}
              {!fieldErrors.username && usernameStatus === "available" && (
                <Text style={styles.fieldSuccess}>Username is available!</Text>
              )}
            </View>

            {/* Email */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={[inputStyle("email"), fieldErrors.email && styles.inputWrapperError]}>
                <Ionicons name="mail-outline" size={18} color={focusedField === "email" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.textMuted}
                  value={email}
                  onChangeText={(v) => { setEmail(v); setFieldErrors((p) => { const n = { ...p }; delete n.email; return n; }); }}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
              {fieldErrors.email && <Text style={styles.fieldError}>{fieldErrors.email}</Text>}
            </View>

            {/* Password */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={[inputStyle("password"), fieldErrors.password && styles.inputWrapperError]}>
                <Ionicons name="lock-closed-outline" size={18} color={focusedField === "password" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Min. 8 characters"
                  placeholderTextColor={COLORS.textMuted}
                  value={password}
                  onChangeText={(v) => { setPassword(v); setFieldErrors((p) => { const n = { ...p }; delete n.password; return n; }); }}
                  secureTextEntry={!showPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeButton}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
              {fieldErrors.password && <Text style={styles.fieldError}>{fieldErrors.password}</Text>}
            </View>

            {/* Confirm Password */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={[inputStyle("confirmPassword"), fieldErrors.confirmPassword && styles.inputWrapperError]}>
                <Ionicons name="lock-closed-outline" size={18} color={focusedField === "confirmPassword" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  placeholder="Re-enter password"
                  placeholderTextColor={COLORS.textMuted}
                  value={confirmPassword}
                  onChangeText={(v) => { setConfirmPassword(v); setFieldErrors((p) => { const n = { ...p }; delete n.confirmPassword; return n; }); }}
                  secureTextEntry={!showConfirm}
                  onFocus={() => setFocusedField("confirmPassword")}
                  onBlur={() => setFocusedField(null)}
                />
                <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} style={styles.eyeButton}>
                  <Ionicons name={showConfirm ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
              {fieldErrors.confirmPassword && <Text style={styles.fieldError}>{fieldErrors.confirmPassword}</Text>}
            </View>

            {error && <Text style={[styles.fieldError, { marginBottom: 8 }]}>{error}</Text>}

            {/* Register Button */}
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
              onPress={handleRegister}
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
                  <Text style={styles.primaryButtonText}>Create Account</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>

            {/* Login Link */}
            <View style={styles.loginRow}>
              <Text style={styles.loginText}>{"Already have an account? "}</Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.loginLink}>Sign in</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>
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
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 60, paddingBottom: 40 },
  header: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 32,
  },
  backButton: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    alignItems: "center", justifyContent: "center",
  },
  logo: { width: 120, height: 68 },
  titleSection: { marginBottom: 28 },
  title: { fontSize: 28, fontWeight: "800", color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, color: COLORS.textSecondary, marginTop: 4 },
  card: {
    backgroundColor: COLORS.surface, borderRadius: 24,
    borderWidth: 1, borderColor: COLORS.surfaceBorder, padding: 24,
  },
  fieldGroup: { marginBottom: 14 },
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
  atSymbol: { fontSize: 16, color: COLORS.textMuted, marginRight: 6 },
  usernameStatus: { marginLeft: 8 },
  fieldError: { fontSize: 12, color: COLORS.error, marginTop: 4 },
  fieldSuccess: { fontSize: 12, color: "#22C55E", marginTop: 4 },
  eyeButton: { padding: 4 },
  primaryButton: { borderRadius: 14, overflow: "hidden", marginTop: 8 },
  primaryButtonDisabled: { opacity: 0.6 },
  gradientButton: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
  loginRow: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 20 },
  loginText: { color: COLORS.textSecondary, fontSize: 14 },
  loginLink: { color: COLORS.primaryLight, fontSize: 14, fontWeight: "600" },
});
