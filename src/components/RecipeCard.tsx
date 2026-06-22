import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { COLORS } from "@/constants/theme";
import { RecipeFeedItem } from "@/lib/types/services/recipeService";
import { timeAgo } from "@/lib/timeAgo";

interface RecipeCardProps {
  recipe: RecipeFeedItem;
  onToggleLike: (recipeId: string, isLiked: boolean) => void;
  onToggleSave: (recipeId: string, isSaved: boolean) => void;
}

export default function RecipeCard({ recipe, onToggleLike, onToggleSave }: RecipeCardProps) {
  const authorName = [recipe.author?.first_name, recipe.author?.last_name].filter(Boolean).join(" ") || recipe.author?.username || "Unknown";

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => router.push(`/recipe/${recipe.id}`)}
    >
      {/* Food Image */}
      <View style={styles.imageContainer}>
        {recipe.image_url ? (
          <Image source={{ uri: recipe.image_url }} style={styles.image} />
        ) : (
          <LinearGradient colors={[COLORS.primary, COLORS.primaryLight]} style={styles.imagePlaceholder}>
            <Ionicons name="restaurant-outline" size={32} color="#fff" />
          </LinearGradient>
        )}
        <View style={styles.difficultyBadge}>
          <Text style={styles.difficultyText}>{recipe.difficulty}</Text>
        </View>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={1}>{recipe.title}</Text>
        <Text style={styles.description} numberOfLines={2}>{recipe.description}</Text>

        {/* Author & Meta */}
        <View style={styles.metaRow}>
          <TouchableOpacity
            style={styles.authorRow}
            onPress={() => router.push(`/user/${recipe.user_id}`)}
            activeOpacity={0.7}
          >
            {recipe.author?.avatar_url ? (
              <Image source={{ uri: recipe.author.avatar_url }} style={styles.authorAvatar} />
            ) : (
              <View style={[styles.authorAvatar, styles.authorAvatarFallback]}>
                <Text style={styles.authorInitial}>{authorName[0]?.toUpperCase()}</Text>
              </View>
            )}
            <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Text style={styles.authorName} numberOfLines={1}>{authorName}</Text>
              {recipe.author?.verified && (
                <Ionicons name="checkmark-circle" size={14} color="#2196F3" />
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.cookingTime}>
            <Ionicons name="time-outline" size={13} color={COLORS.textMuted} />
            <Text style={styles.cookingTimeText}>{recipe.cooking_time}m</Text>
          </View>
        </View>

        <Text style={styles.timestamp}>{timeAgo(recipe.created_at)}</Text>

        {/* Rating */}
        {recipe.rating_count > 0 && (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color="#F59E0B" />
            <Text style={styles.ratingText}>{recipe.avg_rating}</Text>
            <Text style={styles.ratingCount}>({recipe.rating_count})</Text>
          </View>
        )}

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onToggleLike(recipe.id, recipe.is_liked)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={recipe.is_liked ? "heart" : "heart-outline"}
              size={18}
              color={recipe.is_liked ? COLORS.error : COLORS.textMuted}
            />
            <Text style={[styles.actionText, recipe.is_liked && { color: COLORS.error }]}>
              {recipe.likes_count}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} activeOpacity={0.7}>
            <Ionicons name="chatbubble-outline" size={16} color={COLORS.textMuted} />
            <Text style={styles.actionText}>{recipe.comments_count}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => onToggleSave(recipe.id, recipe.is_saved)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={recipe.is_saved ? "bookmark" : "bookmark-outline"}
              size={18}
              color={recipe.is_saved ? COLORS.primary : COLORS.textMuted}
            />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginBottom: 16,
    overflow: "hidden",
  },
  imageContainer: {
    position: "relative",
    width: "100%",
    height: 180,
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  imagePlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  difficultyBadge: {
    position: "absolute",
    top: 10,
    right: 10,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  difficultyText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
  },
  content: {
    padding: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  description: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginBottom: 10,
  },
  timestamp: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.text,
  },
  ratingCount: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 8,
  },
  authorAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  authorAvatarFallback: {
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  authorInitial: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  authorName: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "500",
  },
  cookingTime: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cookingTimeText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  actions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    borderTopWidth: 1,
    borderTopColor: COLORS.surfaceBorder,
    paddingTop: 10,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  actionText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
});
