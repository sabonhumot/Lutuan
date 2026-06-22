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
  Alert,
  Dimensions,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Linking from "expo-linking";
import { Share } from "react-native";
import { COLORS } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import FollowButton from "@/components/FollowButton";
import {
  fetchRecipeDetails,
  fetchAuthors,
  addComment,
  editComment,
  deleteComment,
  toggleLikeRecipe,
  toggleSaveRecipe,
  submitRating,
  fetchRatingBreakdown,
  type RatingBreakdown,
} from "@/lib/types/services/recipeService";
import { createNotification } from "@/lib/types/services/notificationService";
import { isFollowing } from "@/lib/types/services/followService";
import { timeAgo } from "@/lib/timeAgo";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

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
  const [showMenu, setShowMenu] = useState(false);
  const [ratingBreakdown, setRatingBreakdown] = useState<{ star: number; count: number; percentage: number }[]>([]);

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

      if (user?.id && result.recipe.user_id === user.id) {
        const { data: breakdown } = await fetchRatingBreakdown(id);
        if (breakdown) setRatingBreakdown(breakdown);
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

  const handleShare = async () => {
    if (!recipe) return;
    const url = Linking.createURL(`/recipe/${recipe.id}`);
    const authorName =
      [recipe.author?.first_name, recipe.author?.last_name].filter(Boolean).join(" ") ||
      recipe.author?.username ||
      "a cook";

    try {
      await Share.share({
        message: `Check out "${recipe.title}" by ${authorName} on Lutuan!\n\n${url}`,
        url,
        title: recipe.title,
      });
    } catch {}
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

  const handleDeleteRecipe = () => {
    if (!recipe) return;
    Alert.alert("Delete Recipe", "Are you sure you want to delete this recipe? This cannot be undone.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          const { error } = await deleteRecipe(recipe.id);
          if (!error) router.back();
        },
      },
    ]);
  };

  const handleRate = async (star: number) => {
    if (!recipe || !user) return;
    const isUnrating = recipe.user_rating === star;
    const newRating = isUnrating ? 0 : star;

    const prev = recipe;
    const prevCount = recipe.rating_count;
    const prevAvg = recipe.avg_rating;
    const prevUserRating = recipe.user_rating;

    let newCount = prevCount;
    let newAvg = prevAvg;

    if (isUnrating) {
      newCount = Math.max(0, prevCount - 1);
      newAvg = newCount > 0 ? ((prevAvg * prevCount) - prevUserRating) / newCount : 0;
      newAvg = Math.round(newAvg * 10) / 10;
    } else if (prevUserRating === 0) {
      newCount = prevCount + 1;
      newAvg = ((prevAvg * prevCount) + star) / newCount;
      newAvg = Math.round(newAvg * 10) / 10;
    } else {
      newAvg = ((prevAvg * prevCount) - prevUserRating + star) / prevCount;
      newAvg = Math.round(newAvg * 10) / 10;
    }

    setRecipe({
      ...recipe,
      user_rating: newRating,
      avg_rating: newAvg,
      rating_count: newCount,
    });

    if (isUnrating) {
      await supabase.from("ratings").delete().eq("recipe_id", recipe.id).eq("user_id", user.id);
    } else {
      await submitRating(recipe.id, user.id, star);
      if (recipe.user_id !== user.id) {
        const { error: notifError } = await supabase.from("notifications").insert({
          user_id: recipe.user_id,
          actor_id: user.id,
          type: "recipe_rated",
          recipe_id: recipe.id,
        });
        if (notifError) {
          console.error("Failed to create rating notification:", notifError.message);
        }
      }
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
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Full-bleed hero */}
        <View style={styles.hero}>
          {recipe.image_url ? (
            <Image source={{ uri: recipe.image_url }} style={styles.heroImage} />
          ) : (
            <LinearGradient
              colors={[COLORS.primary, COLORS.primaryLight]}
              style={styles.heroImage}
            >
              <Ionicons name="restaurant-outline" size={48} color="rgba(255,255,255,0.3)" />
            </LinearGradient>
          )}
          <LinearGradient
            colors={["rgba(0,0,0,0.4)", "transparent", "transparent", "rgba(0,0,0,0.6)"]}
            locations={[0, 0.2, 0.6, 1]}
            style={styles.heroGradient}
          />

          {/* Floating back button */}
          <View style={styles.heroBack}>
            <TouchableOpacity
              style={styles.floatingBtn}
              onPress={() => router.back()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={20} color="#fff" />
            </TouchableOpacity>
          </View>

          {/* Floating menu / save */}
          <View style={styles.heroActions}>
            {recipe.user_id === user?.id ? (
              <View>
                <TouchableOpacity
                  style={styles.floatingBtn}
                  onPress={() => setShowMenu(!showMenu)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="ellipsis-horizontal" size={20} color="#fff" />
                </TouchableOpacity>
                {showMenu && (
                  <>
                    <TouchableOpacity
                      style={styles.menuOverlay}
                      onPress={() => setShowMenu(false)}
                      activeOpacity={1}
                    />
                    <View style={styles.menuDropdown}>
                      <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => {
                          setShowMenu(false);
                          handleShare();
                        }}
                      >
                        <Ionicons name="share-outline" size={18} color={COLORS.text} />
                        <Text style={styles.menuItemText}>Share</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => {
                          setShowMenu(false);
                          router.push(`/recipe/edit?id=${recipe.id}`);
                        }}
                      >
                        <Ionicons name="create-outline" size={18} color={COLORS.text} />
                        <Text style={styles.menuItemText}>Edit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => {
                          setShowMenu(false);
                          handleDeleteRecipe();
                        }}
                      >
                        <Ionicons name="trash-outline" size={18} color={COLORS.error} />
                        <Text style={[styles.menuItemText, { color: COLORS.error }]}>Delete</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TouchableOpacity
                  style={styles.floatingBtn}
                  onPress={handleShare}
                  activeOpacity={0.7}
                >
                  <Ionicons name="share-outline" size={20} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.floatingBtn}
                  onPress={handleToggleSave}
                  activeOpacity={0.7}
                >
                  <Ionicons
                    name={recipe.is_saved ? "bookmark" : "bookmark-outline"}
                    size={20}
                    color="#fff"
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Hero bottom info */}
          <View style={styles.heroBottom}>
            <View style={styles.heroCategoryBadge}>
              <Text style={styles.heroCategoryText}>{recipe.category}</Text>
            </View>
          </View>
        </View>

        {/* Title & Author */}
        <View style={styles.titleSection}>
          <Text style={styles.recipeTitle}>{recipe.title}</Text>
          <View style={styles.titleMetaRow}>
            <Text style={styles.postedTime}>{timeAgo(recipe.created_at)}</Text>
            {recipe.rating_count > 0 && (
              <View style={styles.heroRatingBadge}>
                <Ionicons name="star" size={13} color="#F59E0B" />
                <Text style={styles.heroRatingText}>{recipe.avg_rating}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            style={styles.authorCard}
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
            <View style={styles.authorInfo}>
              <View style={styles.authorNameRow}>
                <Text style={styles.authorName}>{authorName}</Text>
                {recipe.author?.verified && (
                  <Ionicons name="checkmark-circle" size={14} color="#2196F3" />
                )}
              </View>
              <Text style={styles.authorUsername}>@{recipe.author?.username || "user"}</Text>
            </View>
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
            <View style={styles.infoIconBg}>
              <Ionicons name="time-outline" size={16} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.infoValue}>{recipe.cooking_time}m</Text>
            <Text style={styles.infoLabel}>Cook</Text>
          </View>
          <View style={styles.infoDivider} />
          <View style={styles.infoItem}>
            <View style={styles.infoIconBg}>
              <Ionicons name="people-outline" size={16} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.infoValue}>{recipe.servings}</Text>
            <Text style={styles.infoLabel}>Servings</Text>
          </View>
          <View style={styles.infoDivider} />
          <View style={styles.infoItem}>
            <View style={styles.infoIconBg}>
              <Ionicons name="speedometer-outline" size={16} color={COLORS.primaryLight} />
            </View>
            <Text style={styles.infoValue}>{recipe.difficulty}</Text>
            <Text style={styles.infoLabel}>Level</Text>
          </View>
        </View>

        {/* Description */}
        {recipe.description ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>About this recipe</Text>
            <Text style={styles.description}>{recipe.description}</Text>
          </View>
        ) : null}

        {/* Ingredients */}
        {ingredients.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ingredients</Text>
            <View style={styles.card}>
              {ingredients.map((ing, i) => (
                <View
                  key={ing.id || i}
                  style={[styles.ingredientRow, i < ingredients.length - 1 && styles.ingredientRowBorder]}
                >
                  <View style={styles.ingredientCheck}>
                    <Ionicons name="ellipse-outline" size={16} color={COLORS.primaryLight} />
                  </View>
                  <Text style={styles.ingredientText}>
                    {ing.quantity ? `${ing.quantity} ` : ""}
                    {ing.ingredient}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Instructions */}
        {instructions.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Instructions</Text>
            {instructions.map((inst, i) => (
              <View key={inst.id} style={styles.instructionCard}>
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{inst.step_number}</Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={styles.stepText}>{inst.instruction}</Text>
                </View>
                {i < instructions.length - 1 && <View style={styles.stepConnector} />}
              </View>
            ))}
          </View>
        )}

        {/* Rating */}
        {recipe.user_id !== user?.id ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Rate this recipe</Text>
            <View style={styles.ratingCard}>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <TouchableOpacity
                    key={star}
                    onPress={() => handleRate(star)}
                    activeOpacity={0.6}
                    style={styles.starBtn}
                  >
                    <Ionicons
                      name={star <= recipe.user_rating ? "star" : "star-outline"}
                      size={32}
                      color={star <= recipe.user_rating ? "#F59E0B" : COLORS.textMuted}
                    />
                  </TouchableOpacity>
                ))}
              </View>
              {recipe.rating_count > 0 && (
                <View style={styles.ratingSummary}>
                  <Ionicons name="star" size={14} color="#F59E0B" />
                  <Text style={styles.ratingSummaryText}>
                    {recipe.avg_rating} ({recipe.rating_count} rating{recipe.rating_count !== 1 ? "s" : ""})
                  </Text>
                </View>
              )}
              {recipe.user_rating > 0 && (
                <Text style={styles.ratingFeedback}>
                  You rated this {recipe.user_rating} star{recipe.user_rating !== 1 ? "s" : ""}
                </Text>
              )}
            </View>
          </View>
        ) : recipe.rating_count > 0 ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Ratings</Text>
            <View style={styles.ratingCard}>
              <View style={styles.ratingOverview}>
                <Text style={styles.ratingBigNumber}>{recipe.avg_rating}</Text>
                <View style={styles.ratingOverviewRight}>
                  <View style={styles.starsRow}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Ionicons
                        key={star}
                        name={star <= Math.round(recipe.avg_rating) ? "star" : "star-outline"}
                        size={16}
                        color="#F59E0B"
                      />
                    ))}
                  </View>
                  <Text style={styles.ratingCount}>{recipe.rating_count} rating{recipe.rating_count !== 1 ? "s" : ""}</Text>
                </View>
              </View>
              <View style={styles.breakdown}>
                {ratingBreakdown.map((row) => (
                  <View key={row.star} style={styles.breakdownRow}>
                    <Text style={styles.breakdownLabel}>{row.star}</Text>
                    <Ionicons name="star" size={10} color="#F59E0B" />
                    <View style={styles.breakdownBarBg}>
                      <View style={[styles.breakdownBarFill, { width: `${row.percentage}%` }]} />
                    </View>
                    <Text style={styles.breakdownCount}>{row.count}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        ) : null}

        {/* Comments */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Comments ({comments.length})</Text>
          {comments.length === 0 && (
            <View style={styles.emptyComments}>
              <Ionicons name="chatbubble-outline" size={32} color={COLORS.textMuted} />
              <Text style={styles.noComments}>No comments yet</Text>
              <Text style={styles.noCommentsSub}>Share your thoughts!</Text>
            </View>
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
                    <View style={styles.commentAuthorRow}>
                      <Text style={styles.commentAuthor}>{cName}</Text>
                      {c.author?.verified && (
                        <Ionicons name="checkmark-circle" size={12} color="#2196F3" />
                      )}
                    </View>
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

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Floating Bottom Bar */}
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={0}
        style={styles.bottomBarWrapper}
      >
        <View style={styles.bottomBar}>
          <TouchableOpacity style={styles.bottomAction} onPress={handleToggleLike}>
            <Ionicons
              name={recipe.is_liked ? "heart" : "heart-outline"}
              size={22}
              color={recipe.is_liked ? COLORS.error : COLORS.textSecondary}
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
              <TouchableOpacity
                onPress={handlePostComment}
                disabled={posting}
                style={styles.sendBtn}
              >
                {posting ? (
                  <ActivityIndicator size="small" color={COLORS.primaryLight} />
                ) : (
                  <Ionicons name="send" size={16} color="#fff" />
                )}
              </TouchableOpacity>
            ) : null}
          </View>

          {!recipe.is_saved && (
            <TouchableOpacity style={styles.bottomAction} onPress={handleToggleSave}>
              <Ionicons name="bookmark-outline" size={22} color={COLORS.textSecondary} />
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.bottomAction} onPress={handleShare}>
            <Ionicons name="share-outline" size={22} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 0,
  },

  /* Hero */
  hero: {
    width: SCREEN_WIDTH,
    height: 380,
    backgroundColor: "#000",
  },
  heroImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  heroGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  floatingBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroBack: {
    position: "absolute",
    top: Platform.OS === "ios" ? 56 : 40,
    left: 16,
    zIndex: 10,
  },
  heroActions: {
    position: "absolute",
    top: Platform.OS === "ios" ? 56 : 40,
    right: 16,
    gap: 10,
    zIndex: 10,
  },
  menuOverlay: {
    position: "absolute",
    top: -1000,
    left: -1000,
    right: -1000,
    bottom: -1000,
    zIndex: 99,
  },
  menuDropdown: {
    position: "absolute",
    top: 44,
    right: 0,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
    zIndex: 100,
    minWidth: 150,
    overflow: "hidden",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  menuItemText: {
    fontSize: 14,
    fontWeight: "500",
    color: COLORS.text,
  },
  heroBottom: {
    position: "absolute",
    bottom: 16,
    left: 20,
  },
  heroCategoryBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
  },
  heroCategoryText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  /* Title Section */
  titleSection: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  recipeTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.text,
    lineHeight: 30,
    marginBottom: 6,
  },
  titleMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  postedTime: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  heroRatingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(245, 158, 11, 0.1)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  heroRatingText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#F59E0B",
  },
  authorCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  authorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  avatarFallback: {
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.primary,
  },
  authorInfo: {
    flex: 1,
  },
  authorNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  authorName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  authorUsername: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },

  /* Quick Info */
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    backgroundColor: COLORS.surface,
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 16,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  infoItem: {
    alignItems: "center",
    gap: 6,
  },
  infoIconBg: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(140, 88, 53, 0.08)",
    alignItems: "center",
    justifyContent: "center",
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
    height: 32,
    backgroundColor: COLORS.surfaceBorder,
  },

  /* Sections */
  section: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    overflow: "hidden",
  },
  description: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 23,
  },

  /* Rating */
  ratingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: 16,
  },
  starsRow: {
    flexDirection: "row",
    gap: 6,
  },
  starBtn: {
    padding: 2,
  },
  ratingSummary: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  ratingSummaryText: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },
  ratingFeedback: {
    fontSize: 13,
    color: COLORS.primaryLight,
    marginTop: 8,
    fontWeight: "500",
  },
  ratingOverview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 16,
  },
  ratingBigNumber: {
    fontSize: 44,
    fontWeight: "800",
    color: COLORS.text,
  },
  ratingOverviewRight: {
    gap: 4,
  },
  ratingCount: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  breakdown: {
    gap: 8,
  },
  breakdownRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  breakdownLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
    width: 12,
    textAlign: "right",
  },
  breakdownBarBg: {
    flex: 1,
    height: 8,
    backgroundColor: "rgba(140, 88, 53, 0.1)",
    borderRadius: 4,
    overflow: "hidden",
  },
  breakdownBarFill: {
    height: "100%",
    backgroundColor: "#F59E0B",
    borderRadius: 4,
  },
  breakdownCount: {
    fontSize: 12,
    color: COLORS.textMuted,
    width: 20,
    textAlign: "right",
  },

  /* Ingredients */
  ingredientRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  ingredientRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  ingredientCheck: {
    width: 24,
    alignItems: "center",
  },
  ingredientText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 20,
  },

  /* Instructions */
  instructionCard: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 0,
  },
  stepNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  stepNumberText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },
  stepContent: {
    flex: 1,
    paddingBottom: 20,
  },
  stepText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  stepConnector: {
    position: "absolute",
    left: 15,
    top: 36,
    bottom: 0,
    width: 2,
    backgroundColor: COLORS.surfaceBorder,
  },

  /* Comments */
  emptyComments: {
    alignItems: "center",
    paddingVertical: 24,
    gap: 6,
  },
  noComments: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
  noCommentsSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  commentItem: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 14,
  },
  commentAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  commentBody: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  commentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  commentAuthorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  commentAuthor: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
  },
  commentTime: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  commentText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  commentActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  commentActionText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  editContainer: {
    marginTop: 4,
  },
  editInput: {
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: 10,
    minHeight: 44,
    textAlignVertical: "top",
  },
  editActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
  },
  editCancel: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  editSave: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primaryLight,
  },

  /* Bottom Bar */
  bottomBarWrapper: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: Platform.OS === "ios" ? 34 : 14,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceBorder,
    gap: 10,
  },
  bottomAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  bottomActionText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
  commentInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.background,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 4,
    gap: 8,
    minHeight: 40,
  },
  commentInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    maxHeight: 60,
    padding: 0,
  },
  sendBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
