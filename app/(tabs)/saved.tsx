import { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
  Image,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { router, useFocusEffect } from "expo-router";
import {
  fetchSavedRecipes,
  type RecipeFeedItem,
} from "@/lib/types/services/recipeService";
import { timeAgo } from "@/lib/timeAgo";

const SCREEN_WIDTH = Dimensions.get("window").width;
const TILE_GAP = 8;
const TILE_SIZE = (SCREEN_WIDTH - 40 - TILE_GAP) / 2;

export default function SavedScreen() {
  const { user } = useAuth();
  const [recipes, setRecipes] = useState<RecipeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSaved = useCallback(
    async (showRefresh = false) => {
      if (!user) return;
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const { data } = await fetchSavedRecipes(user.id);
      setRecipes(data);
      setLoading(false);
      setRefreshing(false);
    },
    [user?.id]
  );

  useFocusEffect(
    useCallback(() => {
      loadSaved();
    }, [loadSaved])
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={COLORS.primary} size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Saved</Text>
        {recipes.length > 0 && (
          <Text style={styles.headerCount}>{recipes.length}</Text>
        )}
      </View>

      {recipes.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="bookmark-outline" size={56} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No saved recipes</Text>
          <Text style={styles.emptySubtext}>Tap the bookmark icon on any recipe to save it here</Text>
        </View>
      ) : (
        <FlatList
          data={recipes}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadSaved(true)}
              tintColor={COLORS.primary}
            />
          }
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.tile}
              onPress={() => router.push(`/recipe/${item.id}`)}
              activeOpacity={0.8}
            >
              {item.image_url ? (
                <Image source={{ uri: item.image_url }} style={styles.tileImage} />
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
                  <Text style={styles.tileDifficultyText}>{item.difficulty}</Text>
                </View>
              </View>
              <View style={styles.tileContent}>
                <Text style={styles.tileTitle} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.tileTime}>{timeAgo(item.created_at)}</Text>
                <View style={styles.tileMeta}>
                  <Ionicons name="heart" size={12} color={COLORS.error} />
                  <Text style={styles.tileMetaText}>{item.likes_count}</Text>
                  <Ionicons name="time-outline" size={12} color={COLORS.textMuted} style={{ marginLeft: 6 }} />
                  <Text style={styles.tileMetaText}>{item.cooking_time}m</Text>
                </View>
              </View>
            </TouchableOpacity>
          )}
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
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.text,
  },
  headerCount: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.textMuted,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: "hidden",
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  emptySubtext: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 18,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 100,
  },
  row: {
    gap: TILE_GAP,
    marginBottom: TILE_GAP,
  },
  tile: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
    overflow: "hidden",
  },
  tileImage: {
    width: "100%",
    height: TILE_SIZE * 0.65,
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
  tileTime: {
    fontSize: 11,
    color: COLORS.textMuted,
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
