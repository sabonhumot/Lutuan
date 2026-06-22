import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { COLORS } from "@/constants/theme";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

type Tab = "users" | "recipes";

interface AdminUser {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  email: string;
  is_admin: boolean;
  verified: boolean;
}

interface AdminRecipe {
  id: string;
  title: string;
  image_url: string | null;
  category: string;
  user_id: string;
  author_username: string;
  created_at: string;
  likes_count: number;
}

export default function AdminPanelScreen() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>("users");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [recipes, setRecipes] = useState<AdminRecipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!profile?.is_admin) {
      router.back();
    }
  }, [profile?.is_admin]);

  const loadUsers = useCallback(async () => {
    const { data, error } = await supabase
      .from("users")
      .select("id, username, first_name, last_name, avatar_url, email, is_admin, verified")
      .order("username", { ascending: true });

    if (error) console.error("Admin loadUsers error:", error.message, error.details, error.hint);
    if (data && data.length > 0) setUsers(data);
    else console.log("Admin loadUsers: empty result, error:", error?.message ?? "none");
  }, []);

  const loadRecipes = useCallback(async () => {
    const { data: recipesData } = await supabase
      .from("recipes")
      .select("id, title, image_url, category, user_id, created_at")
      .order("created_at", { ascending: false });

    if (!recipesData) return;

    const userIds = [...new Set(recipesData.map((r) => r.user_id))];
    const { data: usersData } = await supabase
      .from("users")
      .select("id, username")
      .in("id", userIds);

    const usersMap = new Map(usersData?.map((u) => [u.id, u.username]) ?? []);

    const recipeIds = recipesData.map((r) => r.id);
    const { data: likesData } = await supabase
      .from("likes")
      .select("recipe_id")
      .in("recipe_id", recipeIds);

    const likesCount: Record<string, number> = {};
    likesData?.forEach((l) => {
      likesCount[l.recipe_id] = (likesCount[l.recipe_id] || 0) + 1;
    });

    setRecipes(
      recipesData.map((r) => ({
        id: r.id,
        title: r.title,
        image_url: r.image_url,
        category: r.category,
        user_id: r.user_id,
        author_username: usersMap.get(r.user_id) ?? "unknown",
        created_at: r.created_at,
        likes_count: likesCount[r.id] || 0,
      }))
    );
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    await Promise.all([loadUsers(), loadRecipes()]);
    setLoading(false);
  }, [loadUsers, loadRecipes]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleAdmin = async (userId: string, current: boolean) => {
    const target = users.find((u) => u.id === userId);
    Alert.alert(
      current ? "Remove Admin" : "Make Admin",
      `Are you sure you want to ${current ? "remove admin from" : "make"} ${target?.username}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            await supabase.from("users").update({ is_admin: !current }).eq("id", userId);
            setUsers((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, is_admin: !current } : u))
            );
          },
        },
      ]
    );
  };

  const handleDeleteUser = async (userId: string, username: string) => {
    Alert.alert("Delete User", `Delete @${username}? This will remove all their recipes.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await supabase.from("users").delete().eq("id", userId);
          setUsers((prev) => prev.filter((u) => u.id !== userId));
          setRecipes((prev) => prev.filter((r) => r.user_id !== userId));
        },
      },
    ]);
  };

  const handleDeleteRecipe = async (recipeId: string, title: string) => {
    Alert.alert("Delete Recipe", `Delete "${title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await supabase.from("recipes").delete().eq("id", recipeId);
          setRecipes((prev) => prev.filter((r) => r.id !== recipeId));
        },
      },
    ]);
  };

  const handleToggleVerify = async (userId: string, current: boolean) => {
    await supabase.from("users").update({ verified: !current }).eq("id", userId);
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, verified: !current } : u))
    );
  };

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.username?.toLowerCase().includes(q) ||
      u.first_name?.toLowerCase().includes(q) ||
      u.last_name?.toLowerCase().includes(q) ||
      u.email?.toLowerCase().includes(q)
    );
  });

  const filteredRecipes = recipes.filter((r) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      r.title?.toLowerCase().includes(q) ||
      r.category?.toLowerCase().includes(q) ||
      r.author_username?.toLowerCase().includes(q)
    );
  });

  if (!profile?.is_admin) return null;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Admin Panel</Text>
        <View style={{ width: 36 }} />
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{users.length}</Text>
          <Text style={styles.statLabel}>Users</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{recipes.length}</Text>
          <Text style={styles.statLabel}>Recipes</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{users.filter((u) => u.is_admin).length}</Text>
          <Text style={styles.statLabel}>Admins</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(["users", "recipes"] as Tab[]).map((t) => (
          <TouchableOpacity
            key={t}
            style={[styles.tab, tab === t && styles.tabActive]}
            onPress={() => { setTab(t); setSearch(""); }}
          >
            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
              {t === "users" ? "Users" : "Recipes"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Ionicons name="search-outline" size={16} color={COLORS.textMuted} />
        <TextInput
          style={styles.searchInput}
          placeholder={`Search ${tab}...`}
          placeholderTextColor={COLORS.textMuted}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.primaryLight} size="large" />
        </View>
      ) : tab === "users" ? (
        <FlatList
          data={filteredUsers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.userCard}>
              <TouchableOpacity
                style={styles.userRow}
                onPress={() => router.push(`/user/${item.id}`)}
                activeOpacity={0.7}
              >
                {item.avatar_url ? (
                  <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarInitial}>
                      {(item.first_name || item.username || "?")[0]?.toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.userInfo}>
                  <View style={styles.userNameRow}>
                    <Text style={styles.userName} numberOfLines={1}>
                      {item.first_name || item.username}
                    </Text>
                    {item.is_admin && (
                      <Ionicons name="shield-checkmark" size={14} color={COLORS.primary} />
                    )}
                    {item.verified && (
                      <Ionicons name="checkmark-circle" size={14} color="#2196F3" />
                    )}
                  </View>
                  <Text style={styles.userEmail} numberOfLines={1}>@{item.username}</Text>
                </View>
              </TouchableOpacity>

              <View style={styles.userActions}>
                <TouchableOpacity
                  style={[styles.actionPill, item.is_admin && styles.actionPillActive]}
                  onPress={() => handleToggleAdmin(item.id, item.is_admin)}
                >
                  <Ionicons
                    name={item.is_admin ? "shield-checkmark" : "shield-checkmark-outline"}
                    size={14}
                    color={item.is_admin ? COLORS.error : COLORS.primary}
                  />
                  <Text style={[styles.actionPillText, item.is_admin && { color: COLORS.error }]}>
                    {item.is_admin ? "Remove Admin" : "Make Admin"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionPill, item.verified && styles.actionPillActive]}
                  onPress={() => handleToggleVerify(item.id, item.verified ?? false)}
                >
                  <Ionicons
                    name={item.verified ? "checkmark-circle" : "checkmark-circle-outline"}
                    size={14}
                    color={item.verified ? "#2196F3" : COLORS.textMuted}
                  />
                  <Text style={[styles.actionPillText, item.verified && { color: "#2196F3" }]}>
                    {item.verified ? "Verified" : "Verify"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionPill, { borderColor: COLORS.error }]}
                  onPress={() => handleDeleteUser(item.id, item.username)}
                >
                  <Ionicons name="trash-outline" size={14} color={COLORS.error} />
                  <Text style={[styles.actionPillText, { color: COLORS.error }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No users found</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={filteredRecipes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <View style={styles.recipeCard}>
              <TouchableOpacity
                style={styles.recipeRow}
                onPress={() => router.push(`/recipe/${item.id}`)}
                activeOpacity={0.7}
              >
                {item.image_url ? (
                  <Image source={{ uri: item.image_url }} style={styles.recipeImage} />
                ) : (
                  <View style={[styles.recipeImage, styles.recipeImageFallback]}>
                    <Ionicons name="restaurant-outline" size={20} color={COLORS.textMuted} />
                  </View>
                )}
                <View style={styles.recipeInfo}>
                  <Text style={styles.recipeTitle} numberOfLines={1}>{item.title}</Text>
                  <Text style={styles.recipeMeta} numberOfLines={1}>
                    @{item.author_username} · {item.category}
                  </Text>
                  <View style={styles.recipeStats}>
                    <Ionicons name="heart" size={12} color={COLORS.error} />
                    <Text style={styles.recipeStatText}>{item.likes_count}</Text>
                  </View>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => handleDeleteRecipe(item.id, item.title)}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.error} />
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>No recipes found</Text>
            </View>
          }
        />
      )}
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
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.text,
  },
  statLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "500",
    marginTop: 2,
  },
  tabRow: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 8,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  tabActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    color: "#fff",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.inputBorder,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
    padding: 0,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 100,
    gap: 10,
  },
  userCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: 12,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  avatar: {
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
  userInfo: {
    flex: 1,
  },
  userNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  userName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
    flexShrink: 1,
  },
  userEmail: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  userActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  actionPillActive: {
    backgroundColor: "rgba(140, 88, 53, 0.06)",
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  recipeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    padding: 10,
    gap: 10,
  },
  recipeRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  recipeImage: {
    width: 50,
    height: 50,
    borderRadius: 10,
  },
  recipeImageFallback: {
    backgroundColor: COLORS.surfaceBorder,
    alignItems: "center",
    justifyContent: "center",
  },
  recipeInfo: {
    flex: 1,
  },
  recipeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.text,
  },
  recipeMeta: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  recipeStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  recipeStatText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(239, 68, 68, 0.08)",
  },
  empty: {
    alignItems: "center",
    paddingTop: 40,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
});
