import React from "react";
import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { COLORS } from "@/constants/theme";
import { RecipeFeedItem } from "@/lib/types/services/recipeService";

interface CompactRecipeCardProps {
  recipe: RecipeFeedItem;
  onToggleLike: (recipeId: string, isLiked: boolean) => void;
  onToggleSave: (recipeId: string, isSaved: boolean) => void;
}

export default function CompactRecipeCard({
  recipe,
  onToggleLike,
  onToggleSave,
}: CompactRecipeCardProps) {
  const authorName =
    [recipe.author?.first_name, recipe.author?.last_name]
      .filter(Boolean)
      .join(" ") ||
    recipe.author?.username ||
    "Unknown";

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.85}
      onPress={() => router.push(`/recipe/${recipe.id}`)}
    >
      {/* Image */}
      <View style={styles.imageContainer}>
        {recipe.image_url ? (
          <Image source={{ uri: recipe.image_url }} style={styles.image} />
        ) : (
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryLight]}
            style={styles.image}
          >
            <Ionicons name="restaurant-outline" size={24} color="rgba(255,255,255,0.5)" />
          </LinearGradient>
        )}

        {/* Category pill */}
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{recipe.category}</Text>
        </View>

        {/* Save button */}
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={() => onToggleSave(recipe.id, recipe.is_saved)}
          activeOpacity={0.7}
        >
          <Ionicons
            name={recipe.is_saved ? "bookmark" : "bookmark-outline"}
            size={14}
            color="#fff"
          />
        </TouchableOpacity>
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text style={styles.title} numberOfLines={2}>
          {recipe.title}
        </Text>

        {/* Author */}
        <View style={styles.authorRow}>
          {recipe.author?.avatar_url ? (
            <Image source={{ uri: recipe.author.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarInitial}>
                {authorName[0]?.toUpperCase()}
              </Text>
            </View>
          )}
          <Text style={styles.authorName} numberOfLines={1}>
            {authorName}
          </Text>
          {recipe.author?.verified && (
            <Ionicons name="checkmark-circle" size={11} color="#2196F3" />
          )}
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Ionicons
              name={recipe.is_liked ? "heart" : "heart-outline"}
              size={12}
              color={recipe.is_liked ? COLORS.error : COLORS.textMuted}
            />
            <Text style={styles.statText}>{recipe.likes_count}</Text>
          </View>

          {recipe.rating_count > 0 && (
            <View style={styles.stat}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.statText}>{recipe.avg_rating}</Text>
            </View>
          )}

          <View style={styles.stat}>
            <Ionicons name="time-outline" size={12} color={COLORS.textMuted} />
            <Text style={styles.statText}>{recipe.cooking_time}m</Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    marginBottom: 12,
    overflow: "hidden",
    marginHorizontal: 4,
  },
  imageContainer: {
    position: "relative",
    width: "100%",
    height: 130,
  },
  image: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  categoryPill: {
    position: "absolute",
    bottom: 8,
    left: 8,
    backgroundColor: "rgba(0,0,0,0.5)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  categoryText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600",
  },
  saveBtn: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 10,
  },
  title: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    lineHeight: 18,
    marginBottom: 6,
  },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 6,
  },
  avatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  avatarFallback: {
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
    fontSize: 8,
    fontWeight: "700",
    color: COLORS.primary,
  },
  authorName: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontWeight: "500",
    flexShrink: 1,
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  statText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
});
