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
  Alert,
} from "react-native";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { COLORS } from "@/constants/theme";
import { CATEGORIES, DIFFICULTIES } from "@/types/database";
import * as FileSystem from "expo-file-system/legacy";
import { decode } from "base64-arraybuffer";

type FieldKey = "title" | "description" | "cookingTime" | "servings";

export default function CreateScreen() {
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [cookingTime, setCookingTime] = useState("");
  const [servings, setServings] = useState("");
  const [difficulty, setDifficulty] = useState<"Easy" | "Medium" | "Hard">("Medium");
  const [ingredients, setIngredients] = useState<string[]>([""]);
  const [instructions, setInstructions] = useState<string[]>([""]);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldKey | null>(null);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);

  const inputStyle = (field: FieldKey) => [
    styles.inputWrapper,
    focusedField === field && styles.inputWrapperFocused,
  ];

  async function handlePickImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setError("Permission to access media library was denied.");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: "images",
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    setUploading(true);
    setError(null);

    try {
      const base64 = await FileSystem.readAsStringAsync(asset.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const filePath = `${user?.id}/${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("recipes")
        .upload(filePath, decode(base64), {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from("recipes").getPublicUrl(filePath);
      setImageUrl(`${data.publicUrl}?t=${Date.now()}`);
    } catch (err: any) {
      setError(err.message ?? "Failed to upload image.");
    } finally {
      setUploading(false);
    }
  }

  function addIngredient() {
    setIngredients([...ingredients, ""]);
  }

  function removeIngredient(index: number) {
    if (ingredients.length <= 1) return;
    setIngredients(ingredients.filter((_, i) => i !== index));
  }

  function updateIngredient(index: number, value: string) {
    const updated = [...ingredients];
    updated[index] = value;
    setIngredients(updated);
  }

  function addInstruction() {
    setInstructions([...instructions, ""]);
  }

  function removeInstruction(index: number) {
    if (instructions.length <= 1) return;
    setInstructions(instructions.filter((_, i) => i !== index));
  }

  function updateInstruction(index: number, value: string) {
    const updated = [...instructions];
    updated[index] = value;
    setInstructions(updated);
  }

  async function handleSave() {
    const errors: Record<string, string> = {};
    if (!title.trim()) errors.title = "Recipe name is required.";
    if (!description.trim()) errors.description = "Description is required.";
    if (!category) errors.category = "Category is required.";

    if (Object.keys(errors).length > 0) {
      setError(Object.values(errors)[0]);
      return;
    }

    const validIngredients = ingredients.filter((i) => i.trim());
    const validInstructions = instructions.filter((i) => i.trim());

    if (validIngredients.length === 0) {
      setError("Add at least one ingredient.");
      return;
    }
    if (validInstructions.length === 0) {
      setError("Add at least one instruction step.");
      return;
    }

    setError(null);
    setSaving(true);

    try {
      const { data: recipeData, error: recipeError } = await supabase
        .from("recipes")
        .insert({
          user_id: user?.id,
          title: title.trim(),
          description: description.trim(),
          category,
          difficulty,
          cooking_time: parseInt(cookingTime) || 0,
          servings: parseInt(servings) || 1,
          image_url: imageUrl,
        })
        .select("id")
        .single();

      if (recipeError) throw recipeError;

      const recipeId = recipeData.id;

      // Insert ingredients
      const ingredientRows = validIngredients.map((ing) => ({
        recipe_id: recipeId,
        ingredient: ing.trim(),
        quantity: null,
      }));
      const { error: ingError } = await supabase.from("ingredients").insert(ingredientRows);
      if (ingError) throw ingError;

      // Insert instructions
      const instructionRows = validInstructions.map((inst, i) => ({
        recipe_id: recipeId,
        step_number: i + 1,
        instruction: inst.trim(),
      }));
      const { error: instError } = await supabase.from("instructions").insert(instructionRows);
      if (instError) throw instError;

      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        resetForm();
        router.replace("/(tabs)");
      }, 1200);
    } catch (err: any) {
      setError(err.message ?? "Failed to create recipe.");
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setTitle("");
    setDescription("");
    setCategory("");
    setCookingTime("");
    setServings("");
    setDifficulty("Medium");
    setIngredients([""]);
    setInstructions([""]);
    setImageUrl(null);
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

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>New Recipe</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              activeOpacity={0.8}
            >
              {saving ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.saveButtonText}>Post</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Error */}
          {error && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={COLORS.error} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Success */}
          {success && (
            <View style={styles.successBox}>
              <Ionicons name="checkmark-circle" size={16} color={COLORS.success} />
              <Text style={styles.successText}>Recipe created!</Text>
            </View>
          )}

          {/* Image */}
          <TouchableOpacity
            style={styles.imageContainer}
            onPress={handlePickImage}
            disabled={uploading}
            activeOpacity={0.8}
          >
            {imageUrl ? (
              <Image source={{ uri: imageUrl }} style={styles.image} />
            ) : (
              <View style={styles.imagePlaceholder}>
                {uploading ? (
                  <ActivityIndicator color={COLORS.primaryLight} size="large" />
                ) : (
                  <>
                    <Ionicons name="camera-outline" size={36} color={COLORS.primaryLight} />
                    <Text style={styles.imagePlaceholderText}>Add Photo</Text>
                  </>
                )}
              </View>
            )}
            {imageUrl && !uploading && (
              <View style={styles.imageOverlay}>
                <Ionicons name="camera" size={18} color="#fff" />
                <Text style={styles.imageOverlayText}>Change</Text>
              </View>
            )}
          </TouchableOpacity>

          {/* Recipe Name */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Recipe Name</Text>
            <View style={inputStyle("title")}>
              <Ionicons name="restaurant-outline" size={17} color={focusedField === "title" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                placeholder="e.g. Adobo sa Gata"
                placeholderTextColor={COLORS.textMuted}
                value={title}
                onChangeText={setTitle}
                onFocus={() => setFocusedField("title")}
                onBlur={() => setFocusedField(null)}
              />
            </View>
          </View>

          {/* Description */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Description</Text>
            <View style={[inputStyle("description"), styles.textAreaWrapper]}>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Describe your recipe…"
                placeholderTextColor={COLORS.textMuted}
                value={description}
                onChangeText={setDescription}
                multiline
                numberOfLines={3}
                maxLength={300}
                onFocus={() => setFocusedField("description")}
                onBlur={() => setFocusedField(null)}
                textAlignVertical="top"
              />
            </View>
            <Text style={styles.charCount}>{description.length}/300</Text>
          </View>

          {/* Category */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Category</Text>
            <TouchableOpacity
              style={[styles.inputWrapper, showCategoryDropdown && styles.inputWrapperFocused, error === "Category is required." && styles.inputWrapperError]}
              onPress={() => setShowCategoryDropdown(!showCategoryDropdown)}
              activeOpacity={0.8}
            >
              <Ionicons name="grid-outline" size={17} color={showCategoryDropdown ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
              <Text style={[styles.input, !category && { color: COLORS.textMuted }]}>
                {category || "Select a category"}
              </Text>
              <Ionicons name={showCategoryDropdown ? "chevron-up" : "chevron-down"} size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
            {showCategoryDropdown && (
              <View style={styles.dropdownContainer}>
                <ScrollView nestedScrollEnabled style={styles.dropdownScroll} showsVerticalScrollIndicator={false}>
                  {CATEGORIES.map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[styles.dropdownItem, category === cat && styles.dropdownItemSelected]}
                      onPress={() => { setCategory(cat); setShowCategoryDropdown(false); }}
                    >
                      <Text style={[styles.dropdownItemText, category === cat && styles.dropdownItemTextSelected]}>{cat}</Text>
                      {category === cat && <Ionicons name="checkmark" size={16} color={COLORS.primaryLight} />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>

          {/* Row: Cooking Time + Servings */}
          <View style={styles.row}>
            <View style={[styles.fieldGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Cooking Time (min)</Text>
              <View style={inputStyle("cookingTime")}>
                <Ionicons name="time-outline" size={17} color={focusedField === "cookingTime" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="30"
                  placeholderTextColor={COLORS.textMuted}
                  value={cookingTime}
                  onChangeText={setCookingTime}
                  keyboardType="numeric"
                  onFocus={() => setFocusedField("cookingTime")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>
            <View style={[styles.fieldGroup, { flex: 1, marginLeft: 8 }]}>
              <Text style={styles.label}>Servings</Text>
              <View style={inputStyle("servings")}>
                <Ionicons name="people-outline" size={17} color={focusedField === "servings" ? COLORS.primaryLight : COLORS.textMuted} style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="4"
                  placeholderTextColor={COLORS.textMuted}
                  value={servings}
                  onChangeText={setServings}
                  keyboardType="numeric"
                  onFocus={() => setFocusedField("servings")}
                  onBlur={() => setFocusedField(null)}
                />
              </View>
            </View>
          </View>

          {/* Difficulty */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Difficulty</Text>
            <View style={styles.difficultyRow}>
              {DIFFICULTIES.map((d) => (
                <TouchableOpacity
                  key={d}
                  style={[styles.difficultyBtn, difficulty === d && styles.difficultyBtnActive]}
                  onPress={() => setDifficulty(d)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.difficultyBtnText, difficulty === d && styles.difficultyBtnTextActive]}>{d}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Ingredients */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Ingredients</Text>
            {ingredients.map((ing, i) => (
              <View key={i} style={styles.listItemRow}>
                <View style={[styles.inputWrapper, styles.listItemInput]}>
                  <TextInput
                    style={styles.input}
                    placeholder={`Ingredient ${i + 1}`}
                    placeholderTextColor={COLORS.textMuted}
                    value={ing}
                    onChangeText={(v) => updateIngredient(i, v)}
                  />
                </View>
                {ingredients.length > 1 && (
                  <TouchableOpacity onPress={() => removeIngredient(i)} style={styles.removeBtn}>
                    <Ionicons name="close-circle" size={20} color={COLORS.error} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={styles.addBtn} onPress={addIngredient} activeOpacity={0.7}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.primaryLight} />
              <Text style={styles.addBtnText}>Add Ingredient</Text>
            </TouchableOpacity>
          </View>

          {/* Instructions */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Instructions</Text>
            {instructions.map((inst, i) => (
              <View key={i} style={styles.listItemRow}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{i + 1}</Text>
                </View>
                <View style={[styles.inputWrapper, styles.listItemInput, styles.textAreaWrapperSmall]}>
                  <TextInput
                    style={[styles.input, styles.textAreaSmall]}
                    placeholder={`Step ${i + 1}`}
                    placeholderTextColor={COLORS.textMuted}
                    value={inst}
                    onChangeText={(v) => updateInstruction(i, v)}
                    multiline
                    numberOfLines={2}
                    textAlignVertical="top"
                  />
                </View>
                {instructions.length > 1 && (
                  <TouchableOpacity onPress={() => removeInstruction(i)} style={styles.removeBtn}>
                    <Ionicons name="close-circle" size={20} color={COLORS.error} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity style={styles.addBtn} onPress={addInstruction} activeOpacity={0.7}>
              <Ionicons name="add-circle-outline" size={18} color={COLORS.primaryLight} />
              <Text style={styles.addBtnText}>Add Step</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 120 },
  headerRow: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 20,
  },
  headerTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  saveButton: {
    backgroundColor: COLORS.primary, borderRadius: 20,
    paddingHorizontal: 18, paddingVertical: 8,
  },
  saveButtonDisabled: { opacity: 0.5 },
  saveButtonText: { color: "#fff", fontSize: 14, fontWeight: "700" },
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
  successText: { color: COLORS.success, fontSize: 13, flex: 1 },
  imageContainer: {
    width: "100%", height: 200, borderRadius: 16, overflow: "hidden", marginBottom: 20,
    borderWidth: 2, borderStyle: "dashed", borderColor: COLORS.surfaceBorder,
    backgroundColor: "rgba(140, 88, 53, 0.06)",
  },
  image: { width: "100%", height: "100%", resizeMode: "cover" },
  imagePlaceholder: {
    width: "100%", height: "100%",
    alignItems: "center", justifyContent: "center", gap: 8,
  },
  imagePlaceholderText: { color: COLORS.textMuted, fontSize: 14, fontWeight: "600" },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center", justifyContent: "center", gap: 4,
  },
  imageOverlayText: { color: "#fff", fontSize: 12, fontWeight: "600" },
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
  row: { flexDirection: "row" },
  difficultyRow: { flexDirection: "row", gap: 8 },
  difficultyBtn: {
    flex: 1, paddingVertical: 10, borderRadius: 12,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.surfaceBorder,
    alignItems: "center",
  },
  difficultyBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  difficultyBtnText: { fontSize: 13, fontWeight: "600", color: COLORS.textSecondary },
  difficultyBtnTextActive: { color: "#fff" },
  sectionHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8,
  },
  addBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    paddingVertical: 10, marginTop: 4,
    borderWidth: 1, borderStyle: "dashed", borderColor: COLORS.surfaceBorder,
    borderRadius: 10, backgroundColor: "rgba(140, 88, 53, 0.06)",
  },
  addBtnText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryLight, marginLeft: 4 },
  listItemRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  listItemInput: { flex: 1, height: 46 },
  stepNumber: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center",
  },
  stepNumberText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  removeBtn: { padding: 4 },
  textAreaWrapperSmall: { height: undefined, paddingVertical: 10, alignItems: "flex-start" },
  textAreaSmall: { height: 50, lineHeight: 20 },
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
});
