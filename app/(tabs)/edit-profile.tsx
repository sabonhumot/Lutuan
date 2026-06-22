import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useAuth } from "@/contexts/AuthContext";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { uploadAvatar } from "@/lib/types/services/profileService";
import { supabase } from "@/lib/supabase";
import { CATEGORIES } from "@/types/database";
import { COLORS } from "@/constants/theme";

type FieldKey = "firstName" | "lastName" | "username" | "bio" | "favCuisine";

export default function EditProfileScreen() {
  const { profile, updateProfile } = useAuth();

  const [firstName, setFirstName] = useState(profile?.first_name ?? "");
  const [lastName, setLastName] = useState(profile?.last_name ?? "");
  const [username, setUsername] = useState(profile?.username ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [favCuisine, setFavCuisine] = useState(profile?.favorite_cuisine ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile?.avatar_url ?? null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [showCuisineDropdown, setShowCuisineDropdown] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const userId = profile?.id ?? "";

  const hasChanges =
    firstName !== (profile?.first_name ?? "") ||
    lastName !== (profile?.last_name ?? "") ||
    username !== (profile?.username ?? "") ||
    bio !== (profile?.bio ?? "") ||
    favCuisine !== (profile?.favorite_cuisine ?? "") ||
    avatarUrl !== (profile?.avatar_url ?? null);

  async function handlePickAvatar() {
    if (!userId) return;
    setUploading(true);
    setError(null);
    const { url, error: uploadError } = await uploadAvatar(userId);
    setUploading(false);
    if (uploadError) {
      setError(uploadError);
    } else if (url) {
      setAvatarUrl(url);
    }
  }

  async function handleSave() {
    const errors: Record<string, string> = {};
    if (!firstName.trim()) errors.firstName = "First name is required.";
    if (!username.trim() || username.length < 3) errors.username = "Username must be at least 3 characters.";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(null);
      return;
    }
    setFieldErrors({});
    setError(null);
    setSaving(true);
    const { error: saveError } = await updateProfile({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      username: username.trim().toLowerCase(),
      bio: bio.trim(),
      favorite_cuisine: favCuisine,
      avatar_url: avatarUrl,
    });
    setSaving(false);
    if (saveError) {
      setError(saveError);
    } else {
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        router.back();
      }, 1200);
    }
  }

  async function handleChangePassword() {
    setPasswordError(null);
    setPasswordSuccess(false);

    if (!currentPassword.trim()) {
      setPasswordError("Current password is required");
      return;
    }
    if (!newPassword.trim()) {
      setPasswordError("New password is required");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }

    setChangingPassword(true);

    // Verify current password by re-authenticating
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: profile?.id ? "" : "",
      password: currentPassword,
    });

    // Get actual email from user
    const { data: userData } = await supabase.auth.getUser();
    const email = userData?.user?.email;
    if (email) {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password: currentPassword,
      });
      if (authError) {
        setChangingPassword(false);
        setPasswordError("Current password is incorrect");
        return;
      }
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPassword(false);

    if (error) {
      setPasswordError(error.message);
    } else {
      setPasswordSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => {
        setShowPasswordModal(false);
        setPasswordSuccess(false);
      }, 1200);
    }
  }

  const inputStyle = (field: FieldKey) => [
    styles.inputWrapper,
    focusedField === field && styles.inputWrapperFocused,
    fieldErrors[field] && styles.inputWrapperError,
  ];

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      <LinearGradient
        colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.orbTop} />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <TouchableOpacity onPress={() => router.replace("/(tabs)/profile")} style={styles.backButton}>
              <Ionicons name="arrow-back" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Profile</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving || !hasChanges}
              style={[styles.saveButton, (!hasChanges || saving) && styles.saveButtonDisabled]}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Avatar */}
          <View style={styles.avatarSection}>
            <TouchableOpacity
              style={styles.avatarWrapper}
              onPress={handlePickAvatar}
              disabled={uploading}
              activeOpacity={0.8}
            >
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatar} />
              ) : (
                <LinearGradient colors={[COLORS.primary, COLORS.primaryLight]} style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarInitial}>
                    {([firstName, lastName].filter(Boolean).join(" ") || username || "?")[0].toUpperCase()}
                  </Text>
                </LinearGradient>
              )}

              <View style={styles.avatarOverlay}>
                {uploading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="camera" size={20} color="#fff" />
                    <Text style={styles.changePhotoText}>Change</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>
            <Text style={styles.avatarHint}>Tap to change profile photo</Text>
          </View>

          {/* Notifications */}
          {success && (
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
              <Text style={styles.successText}>Profile updated!</Text>
            </View>
          )}
          {error && <Text style={[styles.fieldError, { marginBottom: 12 }]}>{error}</Text>}

          {/* Form */}
          <View style={styles.formCard}>
            <Text style={styles.formSectionTitle}>Personal Info</Text>

            {/* First Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>First Name</Text>
              <View style={inputStyle("firstName")}>
                <Ionicons
                  name="person-outline" size={17}
                  color={focusedField === "firstName" ? COLORS.primaryLight : COLORS.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="First name"
                  placeholderTextColor={COLORS.textMuted}
                  value={firstName}
                  onChangeText={(v) => { setFirstName(v); setFieldErrors((p) => { const n = { ...p }; delete n.firstName; return n; }); }}
                  autoCapitalize="words"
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
                <Ionicons
                  name="person-outline" size={17}
                  color={focusedField === "lastName" ? COLORS.primaryLight : COLORS.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="Last name"
                  placeholderTextColor={COLORS.textMuted}
                  value={lastName}
                  onChangeText={setLastName}
                  autoCapitalize="words"
                  onFocus={() => setFocusedField("lastName")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>

            {/* Username */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Username</Text>
              <View style={inputStyle("username")}>
                <Text style={styles.atSymbol}>@</Text>
                <TextInput
                  style={styles.input}
                  placeholder="username"
                  placeholderTextColor={COLORS.textMuted}
                  value={username}
                  onChangeText={(v) => { setUsername(v.toLowerCase().replace(/[^a-z0-9_]/g, "")); setFieldErrors((p) => { const n = { ...p }; delete n.username; return n; }); }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  onFocus={() => setFocusedField("username")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
              {fieldErrors.username && <Text style={styles.fieldError}>{fieldErrors.username}</Text>}
            </View>

            {/* Bio */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Bio</Text>
              <View
                style={[
                  styles.inputWrapper,
                  styles.textAreaWrapper,
                  focusedField === "bio" && styles.inputWrapperFocused,
                ]}
              >
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Tell others about yourself…"
                  placeholderTextColor={COLORS.textMuted}
                  value={bio}
                  onChangeText={setBio}
                  multiline
                  numberOfLines={4}
                  maxLength={200}
                  onFocus={() => setFocusedField("bio")}
                  onBlur={() => setFocusedField(null)}
                  textAlignVertical="top"
                />
              </View>
              <Text style={styles.charCount}>{bio.length}/200</Text>
            </View>

            {/* Favorite Cuisine */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Favorite Cuisine</Text>
              <TouchableOpacity
                style={[styles.inputWrapper, showCuisineDropdown && styles.inputWrapperFocused]}
                onPress={() => setShowCuisineDropdown(!showCuisineDropdown)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="restaurant-outline" size={17}
                  color={showCuisineDropdown ? COLORS.primaryLight : COLORS.textMuted}
                  style={styles.inputIcon}
                />
                <Text style={[styles.input, !favCuisine && { color: COLORS.textMuted }]}>
                  {favCuisine || "Select a cuisine"}
                </Text>
                <Ionicons
                  name={showCuisineDropdown ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>

              {showCuisineDropdown && (
                <View style={styles.dropdownContainer}>
                  <ScrollView nestedScrollEnabled style={styles.dropdownScroll} showsVerticalScrollIndicator={false}>
                    {CATEGORIES.map((cat) => (
                      <TouchableOpacity
                        key={cat}
                        style={[
                          styles.dropdownItem,
                          favCuisine === cat && styles.dropdownItemSelected,
                        ]}
                        onPress={() => {
                          setFavCuisine(cat);
                          setShowCuisineDropdown(false);
                        }}
                      >
                        <Text
                          style={[
                            styles.dropdownItemText,
                            favCuisine === cat && styles.dropdownItemTextSelected,
                          ]}
                        >
                          {cat}
                        </Text>
                        {favCuisine === cat && (
                          <Ionicons name="checkmark" size={16} color={COLORS.primaryLight} />
                        )}
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Change Password */}
            <TouchableOpacity
              style={styles.changePasswordBtn}
              onPress={() => {
                setPasswordError(null);
                setPasswordSuccess(false);
                setCurrentPassword("");
                setNewPassword("");
                setConfirmPassword("");
                setShowPasswordModal(true);
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="lock-closed-outline" size={18} color={COLORS.primaryLight} />
              <Text style={styles.changePasswordBtnText}>Change Password</Text>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Change Password Modal */}
      <Modal
        visible={showPasswordModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPasswordModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPasswordModal(false)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalContent}>
            <Text style={styles.modalTitle}>Change Password</Text>

            <View style={styles.modalField}>
              <Text style={styles.label}>Current Password</Text>
              <View style={[styles.inputWrapper, passwordError && styles.inputWrapperError]}>
                <Ionicons name="lock-closed-outline" size={17} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter current password"
                  placeholderTextColor={COLORS.textMuted}
                  value={currentPassword}
                  onChangeText={setCurrentPassword}
                  secureTextEntry={!showCurrentPassword}
                />
                <TouchableOpacity onPress={() => setShowCurrentPassword(!showCurrentPassword)}>
                  <Ionicons name={showCurrentPassword ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.label}>New Password</Text>
              <View style={[styles.inputWrapper, passwordError && styles.inputWrapperError]}>
                <Ionicons name="lock-closed-outline" size={17} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Enter new password"
                  placeholderTextColor={COLORS.textMuted}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  secureTextEntry={!showNewPassword}
                />
                <TouchableOpacity onPress={() => setShowNewPassword(!showNewPassword)}>
                  <Ionicons name={showNewPassword ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.modalField}>
              <Text style={styles.label}>Confirm Password</Text>
              <View style={[styles.inputWrapper, passwordError && styles.inputWrapperError]}>
                <Ionicons name="lock-closed-outline" size={17} color={COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="Confirm new password"
                  placeholderTextColor={COLORS.textMuted}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  secureTextEntry={!showConfirmPassword}
                />
                <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                  <Ionicons name={showConfirmPassword ? "eye-off-outline" : "eye-outline"} size={18} color={COLORS.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {passwordError ? (
              <Text style={styles.passwordError}>{passwordError}</Text>
            ) : null}
            {passwordSuccess ? (
              <Text style={styles.passwordSuccess}>Password updated!</Text>
            ) : null}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowPasswordModal(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveBtn, changingPassword && { opacity: 0.5 }]}
                onPress={handleChangePassword}
                disabled={changingPassword}
              >
                {changingPassword ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>Update</Text>
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  orbTop: {
    position: "absolute", top: -80, right: -80,
    width: 280, height: 280, borderRadius: 140,
    backgroundColor: "rgba(43,127,232,0.12)",
  },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 100 },
  headerRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 28,
  },
  backButton: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.surfaceBorder,
    alignItems: "center", justifyContent: "center",
  },
  headerTitle: { fontSize: 18, fontWeight: "700", color: COLORS.text },
  saveButton: {
    backgroundColor: COLORS.primary, borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 8,
  },
  saveButtonDisabled: { backgroundColor: "rgba(140, 88, 53, 0.3)" },
  saveButtonText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  avatarSection: { alignItems: "center", marginBottom: 28 },
  avatarWrapper: { position: "relative", width: 100, height: 100, marginBottom: 10 },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: COLORS.primary },
  avatarPlaceholder: {
    width: 100, height: 100, borderRadius: 50,
    alignItems: "center", justifyContent: "center",
    borderWidth: 3, borderColor: "rgba(140, 88, 53, 0.5)",
  },
  avatarInitial: { fontSize: 38, fontWeight: "800", color: "#fff" },
  avatarOverlay: {
    position: "absolute", inset: 0, borderRadius: 50,
    backgroundColor: "rgba(0,0,0,0.5)",
    alignItems: "center", justifyContent: "center", gap: 2,
  },
  changePhotoText: { color: "#fff", fontSize: 11, fontWeight: "600" },
  avatarHint: { fontSize: 12, color: COLORS.textMuted },
  fieldError: { fontSize: 12, color: COLORS.error, marginTop: 4 },
  successBox: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: "rgba(34,197,94,0.1)",
    borderWidth: 1, borderColor: "rgba(34,197,94,0.3)",
    borderRadius: 10, padding: 12, marginBottom: 12,
  },
  successText: { color: COLORS.success, fontSize: 13, flex: 1 },
  formCard: {
    backgroundColor: COLORS.surface, borderRadius: 20,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    padding: 20, marginBottom: 20,
  },
  formSectionTitle: {
    fontSize: 12, fontWeight: "700", color: COLORS.textMuted,
    textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 18,
  },
  fieldGroup: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: "600", color: COLORS.textSecondary, marginBottom: 8 },
  inputWrapper: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: COLORS.inputBg, borderRadius: 12,
    borderWidth: 1, borderColor: COLORS.inputBorder,
    paddingHorizontal: 14, height: 50,
  },
  inputWrapperFocused: { borderColor: COLORS.primary, backgroundColor: "rgba(140, 88, 53, 0.08)" },
  inputWrapperError: { borderColor: COLORS.error },
  textAreaWrapper: { height: undefined, paddingVertical: 14, alignItems: "flex-start" },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: COLORS.text, fontSize: 15, paddingVertical: 0 },
  textArea: { height: 80, lineHeight: 22 },
  charCount: { fontSize: 11, color: COLORS.textMuted, textAlign: "right", marginTop: 4 },
  atSymbol: { fontSize: 16, color: COLORS.textMuted, marginRight: 4 },
  dropdownContainer: {
    backgroundColor: COLORS.backgroundMid, borderRadius: 12,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    marginTop: 6, maxHeight: 220, overflow: "hidden",
  },
  dropdownScroll: { maxHeight: 220 },
  dropdownItem: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
    borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.05)",
  },
  dropdownItemSelected: { backgroundColor: "rgba(140, 88, 53, 0.12)" },
  dropdownItemText: { fontSize: 14, color: COLORS.textSecondary },
  dropdownItemTextSelected: { color: COLORS.primaryLight, fontWeight: "600" },
  primaryButton: { borderRadius: 14, overflow: "hidden" },
  primaryButtonDisabled: { opacity: 0.4 },
  gradientButton: { paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  primaryButtonText: { color: "#fff", fontSize: 16, fontWeight: "700", letterSpacing: 0.3 },
  passwordError: {
    color: COLORS.error,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 4,
  },
  passwordSuccess: {
    color: COLORS.success,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 4,
    fontWeight: "500",
  },
  changePasswordBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginTop: 24,
  },
  changePasswordBtnText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.primaryLight,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  modalContent: {
    width: "100%",
    backgroundColor: COLORS.background,
    borderRadius: 20,
    padding: 24,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 20,
  },
  modalField: {
    marginBottom: 14,
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  modalCancelBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  modalSaveBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  modalSaveText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
});
