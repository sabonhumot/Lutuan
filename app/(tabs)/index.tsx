import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  Image,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useFocusEffect } from "@react-navigation/native";
import { useAuth } from "@/contexts/AuthContext";
import { COLORS } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import {
  fetchRecipes,
  RecipeFeedItem,
  toggleLikeRecipe,
  toggleSaveRecipe,
} from "@/lib/types/services/recipeService";
import { getUnreadCount } from "@/lib/types/services/notificationService";
import CompactRecipeCard from "@/components/CompactRecipeCard";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

type SortOption = "latest" | "most_liked" | "recommended";

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: "latest", label: "Latest" },
  { key: "most_liked", label: "Popular" },
  { key: "recommended", label: "For You" },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function HomeFeedScreen() {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<RecipeFeedItem[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const firstName = user?.user_metadata?.first_name || user?.email?.split("@")[0] || "";

  const loadRecipes = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      setError(null);
      const { data, error: fetchError } = await fetchRecipes(user?.id, sortBy);

      setRecipes(data);
      if (fetchError) setError(fetchError);
      setLoading(false);
      setRefreshing(false);
    },
    [user?.id, sortBy]
  );

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) return;
      getUnreadCount(user.id).then(setUnreadCount);
    }, [user?.id])
  );

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`feed-notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        () => {
          getUnreadCount(user.id).then(setUnreadCount);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  function handleToggleLike(recipeId: string, isLiked: boolean) {
    if (!user) return;
    const recipeOwnerId = recipes.find((r) => r.id === recipeId)?.user_id;
    setRecipes((prev) =>
      prev.map((r) =>
        r.id === recipeId
          ? { ...r, is_liked: !isLiked, likes_count: r.likes_count + (isLiked ? -1 : 1) }
          : r
      )
    );
    toggleLikeRecipe(recipeId, user.id, isLiked, recipeOwnerId);
  }

  function handleToggleSave(recipeId: string, isSaved: boolean) {
    if (!user) return;
    setRecipes((prev) =>
      prev.map((r) => (r.id === recipeId ? { ...r, is_saved: !isSaved } : r))
    );
    toggleSaveRecipe(recipeId, user.id, isSaved);
  }

  const heroRecipe = recipes[0] || null;
  const gridRecipes = recipes.slice(1);

  function renderHero() {
    if (!heroRecipe) return null;

    const authorName =
      [heroRecipe.author?.first_name, heroRecipe.author?.last_name]
        .filter(Boolean)
        .join(" ") ||
      heroRecipe.author?.username ||
      "Unknown";

    return (
      <TouchableOpacity
        style={styles.heroCard}
        activeOpacity={0.9}
        onPress={() => router.push(`/recipe/${heroRecipe.id}`)}
      >
        {heroRecipe.image_url ? (
          <Image source={{ uri: heroRecipe.image_url }} style={styles.heroImage} />
        ) : (
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryLight]}
            style={styles.heroImage}
          >
            <Ionicons name="restaurant-outline" size={40} color="rgba(255,255,255,0.4)" />
          </LinearGradient>
        )}

        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.15)", "rgba(0,0,0,0.7)"]}
          locations={[0, 0.6, 1]}
          style={styles.heroGradient}
        />

        {/* Difficulty badge */}
        <View style={styles.heroDifficulty}>
          <Text style={styles.heroDifficultyText}>{heroRecipe.difficulty}</Text>
        </View>

        {/* Save */}
        <TouchableOpacity
          style={styles.heroSaveBtn}
          onPress={() => handleToggleSave(heroRecipe.id, heroRecipe.is_saved)}
          activeOpacity={0.7}
        >
          <Ionicons
            name={heroRecipe.is_saved ? "bookmark" : "bookmark-outline"}
            size={18}
            color="#fff"
          />
        </TouchableOpacity>

        {/* Bottom info */}
        <View style={styles.heroInfo}>
          <Text style={styles.heroCategory}>{heroRecipe.category}</Text>
          <Text style={styles.heroTitle} numberOfLines={2}>
            {heroRecipe.title}
          </Text>

          <View style={styles.heroMetaRow}>
            <View style={styles.heroAuthorRow}>
              {heroRecipe.author?.avatar_url ? (
                <Image source={{ uri: heroRecipe.author.avatar_url }} style={styles.heroAvatar} />
              ) : (
                <View style={[styles.heroAvatar, styles.heroAvatarFallback]}>
                  <Text style={styles.heroAvatarInitial}>
                    {authorName[0]?.toUpperCase()}
                  </Text>
                </View>
              )}
              <Text style={styles.heroAuthorName} numberOfLines={1}>
                {authorName}
              </Text>
              {heroRecipe.author?.verified && (
                <Ionicons name="checkmark-circle" size={13} color="#2196F3" />
              )}
            </View>

            <View style={styles.heroStats}>
              <TouchableOpacity
                style={styles.heroStat}
                onPress={() => handleToggleLike(heroRecipe.id, heroRecipe.is_liked)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={heroRecipe.is_liked ? "heart" : "heart-outline"}
                  size={15}
                  color={heroRecipe.is_liked ? "#FF6B6B" : "#fff"}
                />
                <Text style={styles.heroStatText}>{heroRecipe.likes_count}</Text>
              </TouchableOpacity>

              <View style={styles.heroStat}>
                <Ionicons name="chatbubble-outline" size={13} color="#fff" />
                <Text style={styles.heroStatText}>{heroRecipe.comments_count}</Text>
              </View>

              <View style={styles.heroStat}>
                <Ionicons name="time-outline" size={13} color="rgba(255,255,255,0.7)" />
                <Text style={styles.heroStatText}>{heroRecipe.cooking_time}m</Text>
              </View>

              {heroRecipe.rating_count > 0 && (
                <View style={styles.heroStat}>
                  <Ionicons name="star" size={13} color="#F59E0B" />
                  <Text style={styles.heroStatText}>{heroRecipe.avg_rating}</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <View style={styles.centered}>
        <StatusBar style="dark" />
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <StatusBar style="dark" />
        <Ionicons name="alert-circle-outline" size={40} color={COLORS.error} />
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => loadRecipes()}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <Image source={require("@/assets/images/Lutuan.png")} style={styles.logo} resizeMode="contain" />
        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => router.push("/(tabs)/notifications")}
          activeOpacity={0.7}
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.text} />
          {unreadCount > 0 && (
            <View style={styles.notifBadge}>
              <Text style={styles.notifBadgeText}>
                {unreadCount > 99 ? "99+" : unreadCount}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      {/* Sort tabs */}
      <View style={styles.sortRow}>
        {SORT_OPTIONS.map((opt) => {
          const isActive = sortBy === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={styles.sortTab}
              onPress={() => setSortBy(opt.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.sortText, isActive && styles.sortTextActive]}>
                {opt.label}
              </Text>
              {isActive && <View style={styles.sortIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Feed */}
      <FlatList
        data={gridRecipes}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        renderItem={({ item }) => (
          <CompactRecipeCard
            recipe={item}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
          />
        )}
        ListHeaderComponent={renderHero}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadRecipes(true)}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          heroRecipe ? null : (
            <View style={styles.emptyContainer}>
              <Ionicons name="restaurant-outline" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>No recipes yet</Text>
              <Text style={styles.emptySubtext}>Be the first to share a recipe!</Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
    gap: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 0,
    paddingRight: 20,
    paddingTop: 60,
    paddingBottom: 12,
  },
  logo: {
    width: 150,
    height: 42,
    marginLeft: -25,
  },
  notifBtn: {
    marginLeft: "auto",
    padding: 4,
    position: "relative",
  },
  notifBadge: {
    position: "absolute",
    top: -2,
    right: -6,
    backgroundColor: COLORS.error,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  notifBadgeText: {
    color: "#fff",
    fontSize: 9,
    fontWeight: "700",
  },
  sortRow: {
    flexDirection: "row",
    paddingHorizontal: 24,
    gap: 24,
    marginBottom: 16,
  },
  sortTab: {
    paddingBottom: 6,
  },
  sortText: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  sortTextActive: {
    color: COLORS.text,
  },
  sortIndicator: {
    height: 2,
    backgroundColor: COLORS.primary,
    borderRadius: 1,
    marginTop: 4,
  },
  listContent: {
    paddingBottom: 100,
  },
  gridRow: {
    paddingHorizontal: 12,
    gap: 0,
  },

  /* Hero card */
  heroCard: {
    width: SCREEN_WIDTH - 32,
    marginHorizontal: 16,
    marginBottom: 20,
    height: 340,
    borderRadius: 20,
    overflow: "hidden",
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
  heroDifficulty: {
    position: "absolute",
    top: 14,
    left: 14,
    backgroundColor: "rgba(0,0,0,0.4)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  heroDifficultyText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
  },
  heroSaveBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroInfo: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 18,
  },
  heroCategory: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primarySoft,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
    lineHeight: 28,
    marginBottom: 12,
  },
  heroMetaRow: {
    gap: 10,
  },
  heroAuthorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  heroAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  heroAvatarFallback: {
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroAvatarInitial: {
    fontSize: 10,
    fontWeight: "700",
    color: "#fff",
  },
  heroAuthorName: {
    fontSize: 13,
    fontWeight: "600",
    color: "#fff",
    flexShrink: 1,
  },
  heroStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  heroStat: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  heroStatText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fff",
  },

  /* Empty / Error */
  errorText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: "center",
    paddingHorizontal: 40,
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: "center",
    paddingTop: 80,
    gap: 8,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.text,
  },
  emptySubtext: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
});
