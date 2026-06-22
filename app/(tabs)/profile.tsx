import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Dimensions,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useAuth } from "@/contexts/AuthContext";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { COLORS } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import FollowButton from "@/components/FollowButton";
import { getFollowCounts, isFollowing } from "@/lib/types/services/followService";

const SCREEN_WIDTH = Dimensions.get("window").width;
const TILE_GAP = 8;
const TILE_SIZE = (SCREEN_WIDTH - 40 - TILE_GAP) / 2;

interface UserRecipe {
  id: string;
  title: string;
  image_url: string | null;
  category: string;
  difficulty: string;
  cooking_time: number;
  likes_count: number;
}

export default function ProfileScreen() {
  const { user, profile, signOut } = useAuth();
  const params = useLocalSearchParams<{ userId?: string }>();
  const [signingOut, setSigningOut] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [recipeCountLocal, setRecipeCountLocal] = useState(0);
  const [isFollowingUser, setIsFollowingUser] = useState(false);
  const [loadingFollow, setLoadingFollow] = useState(true);
  const [isVerified, setIsVerified] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [recipes, setRecipes] = useState<UserRecipe[]>([]);
  const [showAllRecipes, setShowAllRecipes] = useState(false);

  const isOwnProfile = !params.userId || params.userId === user?.id;
  const profileUserId = params.userId || user?.id;

  const loadFollowData = useCallback(async () => {
    if (!profileUserId) return;
    setLoadingFollow(true);
    const counts = await getFollowCounts(profileUserId);
    setFollowerCount(counts.followers);
    setFollowingCount(counts.following);

    const { count } = await supabase
      .from("recipes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", profileUserId);
    setRecipeCountLocal(count ?? 0);

    const { data: userData } = await supabase
      .from("users")
      .select("verified, is_admin")
      .eq("id", profileUserId)
      .maybeSingle();
    if (userData) {
      setIsVerified(userData.verified ?? false);
      setIsAdmin(userData.is_admin ?? false);
    }

    const { data: recipesData } = await supabase
      .from("recipes")
      .select("id, title, image_url, category, difficulty, cooking_time, likes(count)")
      .eq("user_id", profileUserId)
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

    if (!isOwnProfile && user?.id) {
      const following = await isFollowing(user.id, profileUserId);
      setIsFollowingUser(following);
    }
    setLoadingFollow(false);
  }, [profileUserId, isOwnProfile, user?.id]);

  useEffect(() => {
    loadFollowData();
  }, [loadFollowData]);

  // Real-time subscriptions for follow counts and recipe count
  useEffect(() => {
    if (!profileUserId) return;

    const channel = supabase
      .channel(`profile-${profileUserId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "follows", filter: `following_id=eq.${profileUserId}` },
        () => loadFollowData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "follows", filter: `follower_id=eq.${profileUserId}` },
        () => loadFollowData()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "recipes", filter: `user_id=eq.${profileUserId}` },
        () => loadFollowData()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profileUserId, loadFollowData]);

  async function handleSignOut() {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          await signOut();
          setSigningOut(false);
          router.replace("/(auth)/login");
        },
      },
    ]);
  }

  if (!profile) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={{ color: COLORS.textSecondary, fontSize: 16, marginBottom: 12 }}>No profile found.</Text>
        <TouchableOpacity onPress={() => router.push("/(tabs)/edit-profile")} style={{ backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, marginBottom: 12 }}>
          <Text style={{ color: "#fff", fontWeight: "600" }}>Create Profile</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleSignOut} style={{ paddingHorizontal: 20, paddingVertical: 10 }}>
          <Text style={{ color: COLORS.error, fontWeight: "600" }}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isEmailVerified = user?.email_confirmed_at != null;

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {/* Background */}
      <LinearGradient
        colors={[COLORS.background, COLORS.backgroundMid, COLORS.background]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.orbTop} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>Profile</Text>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => router.push("/(tabs)/edit-profile")}
            activeOpacity={0.8}
          >
            <Ionicons name="create-outline" size={18} color={COLORS.primaryLight} />
            <Text style={styles.editButtonText}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Email Verification Banner */}
        {!isEmailVerified && (
          <View style={styles.verifyBanner}>
            <Ionicons name="warning-outline" size={16} color={COLORS.warning} />
            <Text style={styles.verifyBannerText}>
              Your email is not verified. Check your inbox for a verification link.
            </Text>
          </View>
        )}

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
                  {([profile.first_name, profile.last_name].filter(Boolean).join(" ") || profile.username || "?")[0].toUpperCase()}
                </Text>
              </LinearGradient>
            )}
            <View style={styles.avatarBadge}>
              <Ionicons name="camera" size={12} color="#fff" />
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={styles.fullName}>{[profile.first_name, profile.last_name].filter(Boolean).join(" ") || "No name set"}</Text>
            {isAdmin && (
              <Ionicons name="shield-checkmark" size={18} color={COLORS.primary} />
            )}
            {isVerified && (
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

          {!isOwnProfile && profileUserId && (
            <View style={{ marginTop: 14 }}>
              <FollowButton
                currentUserId={user?.id ?? ""}
                targetUserId={profileUserId}
                initialFollowing={isFollowingUser}
                onToggle={(now) => {
                  setIsFollowingUser(now);
                  setFollowerCount((c) => now ? c + 1 : Math.max(0, c - 1));
                }}
              />
            </View>
          )}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statNumber}>{loadingFollow ? "—" : recipeCountLocal}</Text>
            <Text style={styles.statLabel}>Recipes</Text>
          </View>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push(`/user/follow-list?userId=${profileUserId}&type=followers`)}
            activeOpacity={0.7}
          >
            <Text style={styles.statNumber}>{loadingFollow ? "—" : followerCount}</Text>
            <Text style={styles.statLabel}>Followers</Text>
          </TouchableOpacity>
          <View style={styles.statDivider} />
          <TouchableOpacity
            style={styles.statItem}
            onPress={() => router.push(`/user/follow-list?userId=${profileUserId}&type=following`)}
            activeOpacity={0.7}
          >
            <Text style={styles.statNumber}>{loadingFollow ? "—" : followingCount}</Text>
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

        {/* My Recipes */}
        <View style={styles.recipesSection}>
          <Text style={styles.sectionTitle}>My Recipes</Text>
          {recipes.length === 0 ? (
            <View style={styles.emptyRecipes}>
              <Ionicons name="restaurant-outline" size={32} color={COLORS.textMuted} />
              <Text style={styles.emptyRecipesText}>No recipes yet</Text>
            </View>
          ) : (
            <>
              <View style={styles.tileGrid}>
                {(showAllRecipes ? recipes : recipes.slice(0, 2)).map((recipe) => (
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
              {recipes.length > 2 && (
                <TouchableOpacity
                  style={styles.seeMoreBtn}
                  onPress={() => setShowAllRecipes(!showAllRecipes)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.seeMoreText}>
                    {showAllRecipes ? "Show less" : `See all ${recipes.length} recipes`}
                  </Text>
                  <Ionicons
                    name={showAllRecipes ? "chevron-up" : "chevron-down"}
                    size={14}
                    color={COLORS.primaryLight}
                  />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>

        {/* Account Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoCardTitle}>Account</Text>

          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="mail-outline" size={16} color={COLORS.primaryLight} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email}</Text>
            </View>
            {isEmailVerified ? (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={COLORS.primaryLight} />
                <Text style={styles.verifiedText}>Verified</Text>
              </View>
            ) : (
              <View style={styles.unverifiedBadge}>
                <Text style={styles.unverifiedText}>Unverified</Text>
              </View>
            )}
          </View>

          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="calendar-outline" size={16} color={COLORS.primaryLight} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Member since</Text>
              <Text style={styles.infoValue}>
                {new Date(profile.created_at).toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
            </View>
          </View>
        </View>

        {/* Actions */}
        {isAdmin && (
          <View style={styles.actionsCard}>
            <TouchableOpacity
              style={styles.actionRow}
              onPress={() => router.push("/admin")}
              activeOpacity={0.7}
            >
              <View style={styles.actionLeft}>
                <View style={[styles.actionIcon, { backgroundColor: "rgba(140,88,53,0.12)" }]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.primary} />
                </View>
                <Text style={[styles.actionText, { color: COLORS.primary }]}>Admin Panel</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.actionsCard}>
          <TouchableOpacity
            style={styles.actionRow}
            onPress={handleSignOut}
            disabled={signingOut}
            activeOpacity={0.7}
          >
            <View style={styles.actionLeft}>
              <View style={[styles.actionIcon, { backgroundColor: "rgba(239,68,68,0.12)" }]}>
                <Ionicons name="log-out-outline" size={18} color={COLORS.error} />
              </View>
              <Text style={[styles.actionText, { color: COLORS.error }]}>
                {signingOut ? "Signing out…" : "Sign Out"}
              </Text>
            </View>
            {signingOut ? (
              <ActivityIndicator size="small" color={COLORS.error} />
            ) : (
              <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  loadingContainer: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: COLORS.background },
  orbTop: {
    position: "absolute", top: -80, right: -80,
    width: 280, height: 280, borderRadius: 140,
    backgroundColor: "rgba(140, 88, 53, 0.12)",
  },
  scrollContent: { paddingHorizontal: 20, paddingTop: 60, paddingBottom: 120 },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  headerTitle: { fontSize: 22, fontWeight: "800", color: COLORS.text },
  editButton: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "rgba(140, 88, 53, 0.12)",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.25)",
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
  },
  editButtonText: { color: COLORS.primaryLight, fontSize: 13, fontWeight: "600" },
  verifyBanner: {
    flexDirection: "row", alignItems: "center", gap: 10,
    backgroundColor: "rgba(245,158,11,0.08)",
    borderWidth: 1, borderColor: "rgba(245,158,11,0.25)",
    borderRadius: 12, padding: 12, marginBottom: 20,
  },
  verifyBannerText: { flex: 1, fontSize: 13, color: COLORS.warning, lineHeight: 18 },
  avatarSection: { alignItems: "center", marginBottom: 24 },
  avatarWrapper: { position: "relative", marginBottom: 14 },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: COLORS.primary },
  avatarPlaceholder: {
    width: 100, height: 100, borderRadius: 50,
    alignItems: "center", justifyContent: "center",
    borderWidth: 3, borderColor: "rgba(140, 88, 53, 0.5)",
  },
  avatarInitial: { fontSize: 38, fontWeight: "800", color: "#fff" },
  avatarBadge: {
    position: "absolute", bottom: 2, right: 2,
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: COLORS.primary,
    borderWidth: 2, borderColor: COLORS.background,
    alignItems: "center", justifyContent: "center",
  },
  fullName: { fontSize: 22, fontWeight: "700", color: COLORS.text, marginBottom: 4 },
  username: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 10 },
  cuisineBadge: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: "rgba(140, 88, 53, 0.1)",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.25)",
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20,
  },
  cuisineText: { fontSize: 13, color: COLORS.primaryLight, fontWeight: "500" },
  statsRow: {
    flexDirection: "row", alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    borderRadius: 20, padding: 20, marginBottom: 16,
  },
  statItem: { flex: 1, alignItems: "center" },
  statNumber: { fontSize: 22, fontWeight: "800", color: COLORS.text, marginBottom: 2 },
  statLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: "500" },
  statDivider: { width: 1, height: 40, backgroundColor: COLORS.surfaceBorder },
  bioCard: {
    backgroundColor: COLORS.surface, borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    padding: 16, marginBottom: 16,
  },
  bioLabel: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.8 },
  bioText: { fontSize: 14, color: COLORS.textSecondary, lineHeight: 22 },
  recipesSection: { marginTop: 8, marginBottom: 16 },
  sectionTitle: { fontSize: 17, fontWeight: "700", color: COLORS.text, marginBottom: 14 },
  emptyRecipes: { alignItems: "center", paddingVertical: 32, gap: 8 },
  emptyRecipesText: { fontSize: 14, color: COLORS.textMuted },
  tileGrid: { flexDirection: "row", flexWrap: "wrap", gap: TILE_GAP },
  tile: {
    width: TILE_SIZE, backgroundColor: COLORS.surface, borderRadius: 14,
    borderWidth: 1, borderColor: COLORS.surfaceBorder, overflow: "hidden",
  },
  tileImage: { width: "100%", height: TILE_SIZE * 0.7 },
  tileOverlay: { position: "absolute", top: 8, right: 8 },
  tileDifficulty: {
    backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8,
  },
  tileDifficultyText: { color: "#fff", fontSize: 10, fontWeight: "600" },
  tileContent: { padding: 10 },
  tileTitle: { fontSize: 13, fontWeight: "700", color: COLORS.text, marginBottom: 4 },
  tileMeta: { flexDirection: "row", alignItems: "center" },
  tileMetaText: { fontSize: 11, color: COLORS.textMuted, fontWeight: "500", marginLeft: 3 },
  seeMoreBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 4, marginTop: 12, paddingVertical: 8,
  },
  seeMoreText: { fontSize: 13, fontWeight: "600", color: COLORS.primaryLight },
  infoCard: {
    backgroundColor: COLORS.surface, borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    padding: 16, marginBottom: 16, overflow: "hidden",
  },
  infoCardTitle: { fontSize: 12, fontWeight: "700", color: COLORS.textMuted, marginBottom: 14, textTransform: "uppercase", letterSpacing: 0.8 },
  infoRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.surfaceBorder,
  },
  infoIconWrapper: {
    width: 32, height: 32, borderRadius: 10,
    backgroundColor: "rgba(140, 88, 53, 0.1)", alignItems: "center", justifyContent: "center",
  },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 2 },
  infoValue: { fontSize: 14, color: COLORS.text, fontWeight: "500" },
  verifiedBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: "rgba(140, 88, 53, 0.1)",
    borderWidth: 1, borderColor: "rgba(140, 88, 53, 0.25)",
    borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4,
  },
  verifiedText: { fontSize: 11, color: COLORS.primaryLight, fontWeight: "600" },
  unverifiedBadge: {
    backgroundColor: "rgba(245,158,11,0.1)",
    borderWidth: 1, borderColor: "rgba(245,158,11,0.25)",
    borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4,
  },
  unverifiedText: { fontSize: 11, color: COLORS.warning, fontWeight: "600" },
  actionsCard: {
    backgroundColor: COLORS.surface, borderRadius: 16,
    borderWidth: 1, borderColor: COLORS.surfaceBorder,
    overflow: "hidden", marginBottom: 16,
  },
  actionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16 },
  actionLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  actionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  actionText: { fontSize: 15, color: COLORS.text, fontWeight: "500" },
  actionDivider: { height: 1, backgroundColor: COLORS.surfaceBorder, marginHorizontal: 16 },
});
