import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
  FlatList,
  Dimensions,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import FollowButton from "@/components/FollowButton";
import { getFollowCounts, isFollowing } from "@/lib/types/services/followService";

const SCREEN_WIDTH = Dimensions.get("window").width;
const TILE_GAP = 8;
const TILE_SIZE = (SCREEN_WIDTH - 40 - TILE_GAP) / 2;

interface UserProfile {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  bio: string;
  avatar_url: string | null;
  favorite_cuisine: string;
  created_at: string;
  verified?: boolean;
  is_admin?: boolean;
}

interface UserRecipe {
  id: string;
  title: string;
  image_url: string | null;
  category: string;
  difficulty: string;
  cooking_time: number;
  likes_count: number;
}

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [recipeCount, setRecipeCount] = useState(0);
  const [recipes, setRecipes] = useState<UserRecipe[]>([]);
  const [isFollowingUser, setIsFollowingUser] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const { data } = await supabase
      .from("users")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (data) setProfile(data);

    const counts = await getFollowCounts(id);
    setFollowerCount(counts.followers);
    setFollowingCount(counts.following);

    const { count } = await supabase
      .from("recipes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", id);
    setRecipeCount(count ?? 0);

    const { data: recipesData } = await supabase
      .from("recipes")
      .select("id, title, image_url, category, difficulty, cooking_time, likes(count)")
      .eq("user_id", id)
      .order("created_at", { ascending: false });

    if (recipesData) {
      setRecipes(
        recipesData.map((r: any) => ({
          id: r.id,
          title: r.title ?? "Untitled",
          image_url: r.image_url,
          category: r.category ?? "",
          difficulty: r.difficulty ?? "",
          cooking_time: r.cooking_time ?? 0,
          likes_count: r.likes?.[0]?.count ?? r.likes?.count ?? 0,
        }))
      );
    }

    if (user?.id && user.id !== id) {
      const following = await isFollowing(user.id, id);
      setIsFollowingUser(following);
    }

    setLoading(false);
  }, [id, user?.id]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primaryLight} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ color: COLORS.textMuted }}>User not found</Text>
      </View>
    );
  }

  const displayName =
    [profile.first_name, profile.last_name].filter(Boolean).join(" ") ||
    "No name set";

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          @{profile.username}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Avatar & Name */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrapper}>
            {profile.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatar} />
            ) : (
              <LinearGradient
                colors={[COLORS.primary, COLORS.primaryLight]}
                style={styles.avatarPlaceholder}
              >
                <Text style={styles.avatarInitial}>
                  {displayName[0]?.toUpperCase()}
                </Text>
              </LinearGradient>
            )}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={styles.fullName}>{displayName}</Text>
            {profile.is_admin && (
              <Ionicons name="shield-checkmark" size={18} color={COLORS.primary} />
            )}
            {profile.verified && (
              <Ionicons name="checkmark-circle" size={18} color="#2196F3" />
            )}
          </View>
          <Text style={styles.username}>@{profile.username}</Text>

          {profile.favorite_cuisine ? (
            <View style={styles.cuisineBadge}>
              <Ionicons name="restaurant-outline" size={13} color={COLORS.primaryLight} />
              <Text style={styles.cuisineText}>{profile.favorite_cuisine}</Text>
            </View>
          ) : null}

          {user?.id && user.id !== id && (
            <View style={{ marginTop: 14 }}>
              <FollowButton
                currentUserId={user.id}
                targetUserId={id!}
                initialFollowing={isFollowingUser}
                onToggle={(now) => {
                  setIsFollowingUser(now);
                  setFollowerCount((c) => (now ? c + 1 : Math.max(0, c - 1)));
                }}
              />
            </View>
          )}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{recipeCount}</Text>
            <Text style={styles.statLabel}>Recipes</Text>
          </View>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push(`/user/follow-list?userId=${id}&type=followers`)}
            activeOpacity={0.7}
          >
            <Text style={styles.statNumber}>{followerCount}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push(`/user/follow-list?userId=${id}&type=following`)}
            activeOpacity={0.7}
          >
            <Text style={styles.statNumber}>{followingCount}</Text>
            <Text style={styles.statLabel}>Following</Text>
          </TouchableOpacity>
        </View>

        {/* Bio */}
        {profile.bio ? (
          <View style={styles.bioCard}>
            <Text style={styles.bioLabel}>About</Text>
            <Text style={styles.bioText}>{profile.bio}</Text>
          </View>
        ) : null}

        {/* Recipes */}
        <View style={styles.recipesSection}>
          <Text style={styles.sectionTitle}>Recipes</Text>
          {recipes.length === 0 ? (
            <View style={styles.emptyRecipes}>
              <Ionicons name="restaurant-outline" size={32} color={COLORS.textMuted} />
              <Text style={styles.emptyRecipesText}>No recipes yet</Text>
            </View>
          ) : (
            <View style={styles.tileGrid}>
              {recipes.map((recipe) => (
                <TouchableOpacity
                  key={recipe.id}
                  style={styles.tile}
                  onPress={() => router.push(`/recipe/${recipe.id}`)}
                  activeOpacity={0.8}
                >
                  {recipe.image_url ? (
                    <Image source={{ uri: recipe.image_url }} style={styles.tileImage} />
                  ) : (
                    <LinearGradient
                      colors={[COLORS.primary, COLORS.primaryLight]}
                      style={styles.tileImage}
                    >
                      <Ionicons name="restaurant-outline" size={28} color="#fff" />
                    </LinearGradient>
                  )}
                  <View style={styles.tileOverlay}>
                    <View style={styles.tileDifficulty}>
                      <Text style={styles.tileDifficultyText}>{recipe.difficulty}</Text>
                    </View>
                  </View>
                  <View style={styles.tileContent}>
                    <Text style={styles.tileTitle} numberOfLines={1}>{recipe.title}</Text>
                    <View style={styles.tileMeta}>
                      <Ionicons name="heart" size={12} color={COLORS.error} />
                      <Text style={styles.tileMetaText}>{recipe.likes_count}</Text>
                      <Ionicons name="time-outline" size={12} color={COLORS.textMuted} style={{ marginLeft: 6 }} />
                      <Text style={styles.tileMetaText}>{recipe.cooking_time}m</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 120,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 24,
  },
  avatarWrapper: {
    marginBottom: 14,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    borderColor: COLORS.primary,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "rgba(140, 88, 53, 0.5)",
  },
  avatarInitial: {
    fontSize: 38,
    fontWeight: "800",
    color: "#fff",
  },
  fullName: {
    fontSize: 22,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  username: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  cuisineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(140, 88, 53, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(140, 88, 53, 0.25)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  cuisineText: {
    fontSize: 13,
    color: COLORS.primaryLight,
    fontWeight: "500",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
    alignItems: "center",
  },
  statNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: COLORS.surfaceBorder,
  },
  bioCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: 16,
    marginBottom: 16,
  },
  bioLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  bioText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
  },
  recipesSection: {
    marginTop: 8,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 14,
  },
  emptyRecipes: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 8,
  },
  emptyRecipesText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
  tileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: TILE_GAP,
  },
  tile: {
    width: TILE_SIZE,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    overflow: "hidden",
  },
  tileImage: {
    width: "100%",
    height: TILE_SIZE * 0.7,
  },
  tileOverlay: {
    position: "absolute",
    top: 8,
    right: 8,
  },
  tileDifficulty: {
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  tileDifficultyText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "600",
  },
  tileContent: {
    padding: 10,
  },
  tileTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.text,
    marginBottom: 4,
  },
  tileMeta: {
    flexDirection: "row",
    alignItems: "center",
  },
  tileMetaText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "500",
    marginLeft: 3,
  },
});
