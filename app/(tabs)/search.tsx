import { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Image,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { COLORS } from "@/constants/theme";
import { router } from "expo-router";
import { CATEGORIES } from "@/types/database";
import { useAuth } from "@/contexts/AuthContext";
import {
  searchRecipes,
  searchUsers,
  toggleLikeRecipe,
  toggleSaveRecipe,
  type RecipeFeedItem,
} from "@/lib/types/services/recipeService";
import RecipeCard from "@/components/RecipeCard";
import FollowButton from "@/components/FollowButton";
import { getFollowingIds } from "@/lib/types/services/followService";

type SearchTab = "recipes" | "people";

interface SearchUser {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
}

const FILTERS = ["All", ...CATEGORIES];
const HISTORY_KEY = "search_history";
const MAX_HISTORY = 10;

async function loadHistory(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function saveHistory(history: string[]): Promise<void> {
  try {
    await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {}
}

export default function SearchScreen() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [recipes, setRecipes] = useState<RecipeFeedItem[]>([]);
  const [users, setUsers] = useState<SearchUser[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [searchTab, setSearchTab] = useState<SearchTab>("recipes");
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    loadHistory().then(setHistory);
  }, []);

  function addToHistory(term: string) {
    const trimmed = term.trim();
    if (!trimmed) return;
    const updated = [trimmed, ...history.filter((h) => h !== trimmed)].slice(0, MAX_HISTORY);
    setHistory(updated);
    saveHistory(updated);
  }

  function removeHistoryItem(term: string) {
    const updated = history.filter((h) => h !== term);
    setHistory(updated);
    saveHistory(updated);
  }

  function clearHistory() {
    setHistory([]);
    saveHistory([]);
  }

  const doSearch = useCallback(
    async (showRefresh = false) => {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const category = selectedFilter === "All" ? null : selectedFilter;
      const { data } = await searchRecipes(query, category, user?.id);
      setRecipes(data);
      setHasSearched(true);
      setLoading(false);
      setRefreshing(false);
    },
    [query, selectedFilter, user?.id]
  );

  function handleQueryChange(text: string) {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!text.trim()) {
      setRecipes([]);
      setUsers([]);
      setHasSearched(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      setLoading(true);
      if (searchTab === "recipes") {
        const category = selectedFilter === "All" ? null : selectedFilter;
        searchRecipes(text, category, user?.id).then(({ data }) => {
          setRecipes(data);
          setHasSearched(true);
          setLoading(false);
        });
      } else {
        searchUsers(text).then(async ({ data }) => {
          setUsers(data);
          if (user?.id) {
            const ids = await getFollowingIds(user.id);
            setFollowingIds(ids);
          }
          setHasSearched(true);
          setLoading(false);
        });
      }
    }, 300);
  }

  function handleSubmit() {
    if (query.trim()) {
      addToHistory(query);
      setShowHistory(false);
      doSearch();
    }
  }

  function selectHistory(term: string) {
    setQuery(term);
    setShowHistory(false);
    inputRef.current?.blur();
    const category = selectedFilter === "All" ? null : selectedFilter;
    setLoading(true);
    searchRecipes(term, category, user?.id).then(({ data }) => {
      setRecipes(data);
      setHasSearched(true);
      setLoading(false);
    });
  }

  useEffect(() => {
    if (hasSearched) doSearch();
  }, [selectedFilter]);

  function handleToggleLike(recipeId: string, isLiked: boolean) {
    if (!user) return;
    const recipeOwnerId = recipes.find((r) => r.id === recipeId)?.user_id;
    setRecipes((prev) =>
      prev.map((r) =>
        r.id === recipeId
          ? {
              ...r,
              is_liked: !isLiked,
              likes_count: isLiked ? r.likes_count - 1 : r.likes_count + 1,
            }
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

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Search</Text>
      </View>

      {/* Search Bar */}
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={18} color={COLORS.textMuted} />
        <TextInput
          ref={inputRef}
          style={styles.searchInput}
          placeholder="Search recipes, ingredients, authors..."
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={handleQueryChange}
          onSubmitEditing={handleSubmit}
          returnKeyType="search"
          onFocus={() => setShowHistory(true)}
          onBlur={() => setTimeout(() => setShowHistory(false), 200)}
        />
        {query.length > 0 && (
          <TouchableOpacity onPress={() => { handleQueryChange(""); }}>
            <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Search Tabs */}
      <View style={styles.tabRow}>
        {(["recipes", "people"] as SearchTab[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, searchTab === tab && styles.tabActive]}
            onPress={() => {
              setSearchTab(tab);
              if (query.trim()) handleQueryChange(query);
            }}
            activeOpacity={0.7}
          >
            <Ionicons
              name={tab === "recipes" ? "restaurant-outline" : "people-outline"}
              size={16}
              color={searchTab === tab ? "#fff" : COLORS.textMuted}
            />
            <Text style={[styles.tabText, searchTab === tab && styles.tabTextActive]}>
              {tab === "recipes" ? "Recipes" : "People"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {showHistory && history.length > 0 && !query && (
        <View style={styles.historyContainer}>
          <View style={styles.historyHeader}>
            <Text style={styles.historyTitle}>Recent Searches</Text>
            <TouchableOpacity onPress={clearHistory}>
              <Text style={styles.historyClear}>Clear all</Text>
            </TouchableOpacity>
          </View>
          {history.map((term) => (
            <TouchableOpacity
              key={term}
              style={styles.historyItem}
              onPress={() => selectHistory(term)}
              activeOpacity={0.7}
            >
              <Ionicons name="time-outline" size={16} color={COLORS.textMuted} />
              <Text style={styles.historyText}>{term}</Text>
              <TouchableOpacity onPress={() => removeHistoryItem(term)} hitSlop={8}>
                <Ionicons name="close" size={14} color={COLORS.textMuted} />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Results */}
      {loading && !refreshing ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.primary} size="large" />
        </View>
      ) : searchTab === "people" ? (
        hasSearched && users.length === 0 ? (
          <View style={styles.centered}>
            <Ionicons name="people-outline" size={48} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>No users found</Text>
            <Text style={styles.emptySubtext}>Try a different search</Text>
          </View>
        ) : (
          <FlatList
            data={users}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const name = [item.first_name, item.last_name].filter(Boolean).join(" ") || item.username || "User";
              return (
                <TouchableOpacity
                  style={styles.userRow}
                  onPress={() => router.push(`/user/${item.id}`)}
                  activeOpacity={0.7}
                >
                  {item.avatar_url ? (
                    <Image source={{ uri: item.avatar_url }} style={styles.userAvatar} />
                  ) : (
                    <LinearGradient colors={[COLORS.primary, COLORS.primaryLight]} style={styles.userAvatar}>
                      <Text style={styles.userAvatarText}>{name[0]?.toUpperCase()}</Text>
                    </LinearGradient>
                  )}
                  <View style={styles.userInfo}>
                    <Text style={styles.userName} numberOfLines={1}>{name}</Text>
                    <Text style={styles.userUsername}>@{item.username}</Text>
                  </View>
                  {user?.id && user.id !== item.id && (
                    <FollowButton
                      currentUserId={user.id}
                      targetUserId={item.id}
                      initialFollowing={followingIds.has(item.id)}
                      compact
                    />
                  )}
                </TouchableOpacity>
              );
            }}
          />
        )
      ) : hasSearched && recipes.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="search-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>No recipes found</Text>
          <Text style={styles.emptySubtext}>Try a different search or filter</Text>
        </View>
      ) : (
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
              onRefresh={() => doSearch(true)}
              tintColor={COLORS.primary}
            />
          }
          ListHeaderComponent={
            <View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterContainer}
              >
                {FILTERS.map((f) => {
                  const isActive = selectedFilter === f;
                  return (
                    <TouchableOpacity
                      key={f}
                      style={[styles.filterChip, isActive && styles.filterChipActive]}
                      onPress={() => setSelectedFilter(f)}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.filterText, isActive && styles.filterTextActive]}>{f}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              {hasSearched && recipes.length > 0 && (
                <Text style={styles.resultCount}>{recipes.length} recipe{recipes.length !== 1 ? "s" : ""} found</Text>
              )}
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
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.text,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: 14,
    height: 48,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    padding: 0,
  },
  historyContainer: {
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    overflow: "hidden",
  },
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
  },
  historyTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  historyClear: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primary,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  historyText: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  filterContainer: {
    marginTop: 0,
    paddingHorizontal: 6,
    gap: 8,
    paddingBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.surface,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  filterTextActive: {
    color: "#fff",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: "600",
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 100,
  },
  resultCount: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: "500",
    marginBottom: 12,
  },
  tabRow: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 10,
    gap: 8,
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    backgroundColor: COLORS.surface,
  },
  tabActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: "#fff",
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  userAvatarText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fff",
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 15,
    fontWeight: "600",
    color: COLORS.text,
  },
  userUsername: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
