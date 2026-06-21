import { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import {
  getFollowers,
  getFollowing,
  getFollowingIds,
  type FollowUser,
} from "@/lib/types/services/followService";
import FollowButton from "@/components/FollowButton";

export default function FollowListScreen() {
  const { userId, type } = useLocalSearchParams<{ userId: string; type: "followers" | "following" }>();
  const { user } = useAuth();

  const [users, setUsers] = useState<FollowUser[]>([]);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const data = type === "followers" ? await getFollowers(userId) : await getFollowing(userId);
    setUsers(data);

    if (user?.id) {
      const ids = await getFollowingIds(user.id);
      setFollowingIds(ids);
    }

    setLoading(false);
  }, [userId, type, user?.id]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {type === "followers" ? "Followers" : "Following"}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.primaryLight} size="large" />
        </View>
      ) : users.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons
            name={type === "followers" ? "people-outline" : "person-add-outline"}
            size={48}
            color={COLORS.textMuted}
          />
          <Text style={styles.emptyText}>
            {type === "followers" ? "No followers yet" : "Not following anyone yet"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const name =
              [item.first_name, item.last_name].filter(Boolean).join(" ") ||
              item.username ||
              "User";

            return (
              <TouchableOpacity
                style={styles.userRow}
                onPress={() => router.push(`/user/${item.id}`)}
                activeOpacity={0.7}
              >
                {item.avatar_url ? (
                  <Image source={{ uri: item.avatar_url }} style={styles.avatar} />
                ) : (
                  <LinearGradient
                    colors={[COLORS.primary, COLORS.primaryLight]}
                    style={styles.avatar}
                  >
                    <Text style={styles.avatarInitial}>{name[0]?.toUpperCase()}</Text>
                  </LinearGradient>
                )}
                <View style={styles.userInfo}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                    <Text style={styles.userName} numberOfLines={1}>{name}</Text>
                    {item.verified && (
                      <Ionicons name="checkmark-circle" size={14} color="#2196F3" />
                    )}
                  </View>
                  <Text style={styles.userUsername}>@{item.username}</Text>
                </View>
                {user?.id && user.id !== item.id && (
                  <FollowButton
                    currentUserId={user.id}
                    targetUserId={item.id}
                    initialFollowing={followingIds.has(item.id)}
                    onToggle={(now) => {
                      setFollowingIds((prev) => {
                        const next = new Set(prev);
                        if (now) next.add(item.id);
                        else next.delete(item.id);
                        return next;
                      });
                    }}
                    compact
                  />
                )}
              </TouchableOpacity>
            );
          }}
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
    fontSize: 17,
    fontWeight: "700",
    color: COLORS.text,
  },
  centered: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.textMuted,
    fontWeight: "500",
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 100,
  },
  userRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: {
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
