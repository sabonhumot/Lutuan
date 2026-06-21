import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Image,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import FollowButton from "@/components/FollowButton";
import {
  fetchRecipeDetails,
  toggleLikeRecipe,
  toggleSaveRecipe,
  addComment,
  editComment,
  deleteComment,
  type RecipeFeedItem,
  type IngredientItem,
  type InstructionStep,
  type CommentItem,
} from "@/lib/types/services/recipeService";
import { isFollowing } from "@/lib/types/services/followService";
import { timeAgo } from "@/lib/timeAgo";

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [recipe, setRecipe] = useState<RecipeFeedItem | null>(null);
  const [ingredients, setIngredients] = useState<IngredientItem[]>([]);
  const [instructions, setInstructions] = useState<InstructionStep[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [posting, setPosting] = useState(false);
  const [followingAuthor, setFollowingAuthor] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  const loadRecipe = useCallback(async () => {
    if (!id) return;
    const result = await fetchRecipeDetails(id, user?.id);
    if (result.recipe) {
      setRecipe(result.recipe);
      setIngredients(result.ingredients);
      setInstructions(result.instructions);
      setComments(result.comments);

      if (user?.id && result.recipe.user_id !== user.id) {
        const following = await isFollowing(user.id, result.recipe.user_id);
        setFollowingAuthor(following);
      }
    }
    setLoading(false);
  }, [id, user?.id]);

  useEffect(() => {
    loadRecipe();
  }, [loadRecipe]);

  const handleToggleLike = async () => {
    if (!recipe || !user) return;
    const prev = recipe;
    setRecipe({
      ...recipe,
      is_liked: !recipe.is_liked,
      likes_count: recipe.is_liked ? recipe.likes_count - 1 : recipe.likes_count + 1,
    });
    const { error } = await toggleLikeRecipe(recipe.id, user.id, recipe.is_liked, recipe.user_id);
    if (error) setRecipe(prev);
  };

  const handleToggleSave = async () => {
    if (!recipe || !user) return;
    const prev = recipe;
    setRecipe({ ...recipe, is_saved: !recipe.is_saved });
    const { error } = await toggleSaveRecipe(recipe.id, user.id, recipe.is_saved);
    if (error) setRecipe(prev);
  };

  const handlePostComment = async () => {
    if (!commentText.trim() || !recipe || !user || posting) return;
    setPosting(true);
    const { data, error } = await addComment(recipe.id, user.id, commentText.trim(), recipe.user_id);
    if (data) {
      setComments([data, ...comments]);
      setCommentText("");
      setRecipe({ ...recipe, comments_count: recipe.comments_count + 1 });
    }
    setPosting(false);
  };

  const handleEditComment = async (commentId: string) => {
    if (!editingText.trim()) return;
    const { error } = await editComment(commentId, editingText.trim());
    if (!error) {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, comment: editingText.trim() } : c))
      );
    }
    setEditingCommentId(null);
    setEditingText("");
  };

  const handleDeleteComment = async (commentId: string) => {
    const { error } = await deleteComment(commentId);
    if (!error) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setRecipe((prev) => prev ? { ...prev, comments_count: Math.max(0, prev.comments_count - 1) } : prev);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
      </View>
    );
  }

  if (!recipe) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ color: COLORS.textMuted }}>Recipe not found</Text>
      </View>
    );
  }

  const authorName =
    [recipe.author?.first_name, recipe.author?.last_name]
      .filter(Boolean)
      .join(" ") ||
    recipe.author?.username ||
    "Unknown";

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {recipe.title}
          </Text>
          <View style={{ width: 36 }} />
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Large Image */}
          <View style={styles.heroContainer}>
            {recipe.image_url ? (
              <Image source={{ uri: recipe.image_url }} style={styles.heroImage} />
            ) : (
              <LinearGradient
                colors={[COLORS.primary, COLORS.primaryLight]}
                style={styles.heroImage}
              >
                <Ionicons name="restaurant-outline" size={48} color="#fff" />
              </LinearGradient>
            )}
            <LinearGradient
              colors={["transparent", "rgba(0,0,0,0.7)"]}
              style={styles.heroOverlay}
            />
            <View style={styles.heroBottomInfo}>
              <View style={styles.heroCategoryBadge}>
                <Text style={styles.heroCategoryText}>{recipe.category}</Text>
              </View>
              <View style={styles.heroStats}>
                <View style={styles.heroStat}>
                  <Ionicons name="heart" size={14} color="#fff" />
                  <Text style={styles.heroStatText}>{recipe.likes_count}</Text>
                </View>
                <View style={styles.heroStat}>
                  <Ionicons name="chatbubble" size={12} color="#fff" />
                  <Text style={styles.heroStatText}>{recipe.comments_count}</Text>
                </View>
              </View>
            </View>
          </View>

          {/* Title & Author */}
          <View style={styles.section}>
            <Text style={styles.recipeName}>{recipe.title}</Text>
            <Text style={styles.postedTime}>{timeAgo(recipe.created_at)}</Text>
            <TouchableOpacity
              style={styles.authorRow}
              onPress={() => router.push(`/user/${recipe.user_id}`)}
              activeOpacity={0.7}
            >
              {recipe.author?.avatar_url ? (
                <Image source={{ uri: recipe.author.avatar_url }} style={styles.authorAvatar} />
              ) : (
                <View style={[styles.authorAvatar, styles.avatarFallback]}>
                  <Text style={styles.avatarInitial}>{authorName[0]?.toUpperCase()}</Text>
                </View>
              )}
              <Text style={styles.authorName}>{authorName}</Text>
              {recipe.author?.verified && (
                <Ionicons name="checkmark-circle" size={15} color="#2196F3" />
              )}
              {recipe.user_id !== user?.id && (
                <FollowButton
                  currentUserId={user?.id ?? ""}
                  targetUserId={recipe.user_id}
                  initialFollowing={followingAuthor}
                  compact
                />
              )}
            </TouchableOpacity>
          </View>

          {/* Quick Info */}
          <View style={styles.infoRow}>
            <View style={styles.infoItem}>
              <Ionicons name="time-outline" size={18} color={COLORS.primaryLight} />
              <Text style={styles.infoValue}>{recipe.cooking_time}m</Text>
              <Text style={styles.infoLabel}>Cook Time</Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoItem}>
              <Ionicons name="people-outline" size={18} color={COLORS.primaryLight} />
              <Text style={styles.infoValue}>{recipe.servings}</Text>
              <Text style={styles.infoLabel}>Servings</Text>
            </View>
            <View style={styles.infoDivider} />
            <View style={styles.infoItem}>
              <Ionicons name="speedometer-outline" size={18} color={COLORS.primaryLight} />
              <Text style={styles.infoValue}>{recipe.difficulty}</Text>
              <Text style={styles.infoLabel}>Level</Text>
            </View>
          </View>

          {/* Description */}
          {recipe.description ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Description</Text>
              <Text style={styles.description}>{recipe.description}</Text>
            </View>
          ) : null}

          {/* Ingredients */}
          {ingredients.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Ingredients</Text>
              {ingredients.map((ing, i) => (
                <View key={ing.id || i} style={styles.ingredientRow}>
                  <View style={styles.ingredientDot} />
                  <Text style={styles.ingredientText}>
                    {ing.quantity ? `${ing.quantity} ` : ""}
                    {ing.ingredient}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Instructions */}
          {instructions.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Instructions</Text>
              {instructions.map((inst) => (
                <View key={inst.id} style={styles.stepRow}>
                  <View style={styles.stepBadge}>
                    <Text style={styles.stepBadgeText}>{inst.step_number}</Text>
                  </View>
                  <Text style={styles.stepText}>{inst.instruction}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Comments */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Comments ({comments.length})
            </Text>
            {comments.length === 0 && (
              <Text style={styles.noComments}>No comments yet. Be the first!</Text>
            )}
            {comments.map((c) => {
              const cName =
                [c.author?.first_name, c.author?.last_name]
                  .filter(Boolean)
                  .join(" ") ||
                c.author?.username ||
                "User";
              const isOwn = user?.id === c.user_id;
              const isEditing = editingCommentId === c.id;

              return (
                <View key={c.id} style={styles.commentItem}>
                  <TouchableOpacity
                    onPress={() => router.push(`/user/${c.user_id}`)}
                    activeOpacity={0.7}
                  >
                    {c.author?.avatar_url ? (
                      <Image source={{ uri: c.author.avatar_url }} style={styles.commentAvatar} />
                    ) : (
                      <View style={[styles.commentAvatar, styles.avatarFallback]}>
                        <Text style={styles.avatarInitial}>{cName[0]?.toUpperCase()}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                  <View style={styles.commentBody}>
                    <View style={styles.commentHeader}>
                      <Text style={styles.commentAuthor}>{cName}</Text>
                      {c.author?.verified && (
                        <Ionicons name="checkmark-circle" size={12} color="#2196F3" />
                      )}
                      <Text style={styles.commentTime}>{timeAgo(c.created_at)}</Text>
                    </View>
                    {isEditing ? (
                      <View style={styles.editContainer}>
                        <TextInput
                          style={styles.editInput}
                          value={editingText}
                          onChangeText={setEditingText}
                          multiline
                          autoFocus
                        />
                        <View style={styles.editActions}>
                          <TouchableOpacity onPress={() => setEditingCommentId(null)}>
                            <Text style={styles.editCancel}>Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => handleEditComment(c.id)}>
                            <Text style={styles.editSave}>Save</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.commentText}>{c.comment}</Text>
                        {isOwn && (
                          <View style={styles.commentActions}>
                            <TouchableOpacity
                              onPress={() => {
                                setEditingCommentId(c.id);
                                setEditingText(c.comment);
                              }}
                            >
                              <Text style={styles.commentActionText}>Edit</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => handleDeleteComment(c.id)}>
                              <Text style={[styles.commentActionText, { color: COLORS.error }]}>Delete</Text>
                            </TouchableOpacity>
                          </View>
                        )}
                      </>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* Bottom Bar: Like / Comment Input / Save */}
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.bottomActionRow} onPress={handleToggleLike}>
            <Ionicons
              name={recipe.is_liked ? "heart" : "heart-outline"}
              size={22}
              color={recipe.is_liked ? COLORS.error : COLORS.textMuted}
            />
            <Text style={[styles.bottomActionText, recipe.is_liked && { color: COLORS.error }]}>
              {recipe.likes_count}
            </Text>
          </TouchableOpacity>

          <View style={styles.commentInputContainer}>
            <TextInput
              style={styles.commentInput}
              placeholder="Add a comment..."
              placeholderTextColor={COLORS.textMuted}
              value={commentText}
              onChangeText={setCommentText}
              multiline
              maxLength={300}
            />
            {commentText.trim() ? (
              <TouchableOpacity onPress={handlePostComment} disabled={posting}>
                <Ionicons
                  name="send"
                  size={18}
                  color={posting ? COLORS.textMuted : COLORS.primaryLight}
                />
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity style={styles.bottomAction} onPress={handleToggleSave}>
            <Ionicons
              name={recipe.is_saved ? "bookmark" : "bookmark-outline"}
              size={22}
              color={recipe.is_saved ? COLORS.primary : COLORS.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: Platform.OS === "ios" ? 56 : 40,
    paddingBottom: 10,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginHorizontal: 8,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  heroContainer: {
    width: "100%",
    height: 300,
    position: "relative",
  },
  heroImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
    alignItems: "center",
    justifyContent: "center",
  },
  heroOverlay: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 120,
  },
  heroBottomInfo: {
    position: "absolute",
    bottom: 16,
    left: 20,
    right: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroCategoryBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    backdropFilter: "blur(10px)",
  },
  heroCategoryText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  heroStats: {
    flexDirection: "row",
    gap: 12,
  },
  heroStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  heroStatText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  recipeName: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 4,
  },
  postedTime: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 10,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  authorAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  avatarFallback: {
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  authorName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: COLORS.surface,
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  infoItem: {
    alignItems: "center",
    gap: 4,
  },
  infoValue: {
    fontSize: 15,
    fontWeight: "700",
    color: COLORS.text,
  },
  infoLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  infoDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.surfaceBorder,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 12,
  },
  description: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  ingredientDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primaryLight,
  },
  ingredientText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    flex: 1,
  },
  stepRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 14,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 21,
  },
  noComments: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  commentItem: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  commentAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  commentBody: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 4,
  },
  commentAuthor: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.text,
  },
  commentTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  commentText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  commentActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 6,
  },
  commentActionText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  editContainer: {
    marginTop: 4,
  },
  editInput: {
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.background,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: 8,
    minHeight: 40,
    textAlignVertical: "top",
  },
  editActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 6,
  },
  editCancel: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  editSave: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primaryLight,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 10,
    paddingBottom: Platform.OS === "ios" ? 34 : 14,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.background,
    gap: 10,
  },
  bottomAction: {
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 4,
  },
  bottomActionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingBottom: 4,
  },
  bottomActionText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  commentInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 8,
    maxHeight: 80,
  },
  commentInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    maxHeight: 60,
    padding: 0,
  },
});
