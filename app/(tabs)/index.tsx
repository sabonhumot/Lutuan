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
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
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
import RecipeCard from "@/components/RecipeCard";

type SortOption = "latest" | "most_liked" | "recommended";

const SORT_OPTIONS: { key: SortOption; label: string }[] = [
  { key: "latest", label: "Latest" },
  { key: "most_liked", label: "Most Liked" },
  { key: "recommended", label: "Recommended" },
];

export default function HomeFeedScreen() {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<RecipeFeedItem[]>([]);
  const [sortBy, setSortBy] = useState<SortOption>("latest");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadRecipes = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    else setLoading(true);

    setError(null);
    const { data, error: fetchError } = await fetchRecipes(user?.id, sortBy);

    setRecipes(data);
    if (fetchError) setError(fetchError);
    setLoading(false);
    setRefreshing(false);
  }, [user?.id, sortBy]);

  useEffect(() => {
    loadRecipes();
  }, [loadRecipes]);

  useEffect(() => {
    if (!user?.id) return;

    getUnreadCount(user.id).then(setUnreadCount);

    const channel = supabase
      .channel(`feed-notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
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

  function renderSortTab(option: SortOption) {
    const isActive = sortBy === option;
    return (
      <TouchableOpacity
        key={option}
        style={[styles.sortTab, isActive && styles.sortTabActive]}
        onPress={() => setSortBy(option)}
        activeOpacity={0.7}
      >
        <Text style={[styles.sortTabText, isActive && styles.sortTabTextActive]}>
          {SORT_OPTIONS.find((o) => o.key === option)?.label}
        </Text>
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
      <LinearGradient
        colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <Image source={require("@/assets/images/Lutuan.png")} style={styles.logo} resizeMode="contain" />
        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => router.push("/(tabs)/notifications")}
          activeOpacity={0.7}
        >
          <View style={styles.notifIconContainer}>
            <Ionicons name="notifications-outline" size={22} color={COLORS.text} />
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* Sort Tabs */}
      <View style={styles.sortRow}>
        {SORT_OPTIONS.map((opt) => renderSortTab(opt.key))}
      </View>

      {/* Recipe List */}
      <FlatList
        data={recipes}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <RecipeCard
            recipe={item}
            onToggleLike={handleToggleLike}
            onToggleSave={handleToggleSave}
          />
        )}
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
          <View style={styles.emptyContainer}>
            <Ionicons name="restaurant-outline" size={48} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No recipes yet</Text>
            <Text style={styles.emptySubtext}>Be the first to share a recipe!</Text>
          </View>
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
    gap: 12,
  },
  logo: {
    width: 150,
    height: 42,
    marginLeft: -25,
  },
  notifBtn: {
    marginLeft: "auto",
    padding: 4,
  },
  notifIconContainer: {
    position: "relative",
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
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
    paddingHorizontal: 20,
    gap: 8,
    marginBottom: 12,
  },
  sortTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  sortTabActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  sortTabText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  sortTabTextActive: {
    color: "#fff",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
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
