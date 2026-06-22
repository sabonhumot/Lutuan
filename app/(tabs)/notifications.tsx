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
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import {
  fetchNotifications,
  markAsRead,
  markAllAsRead,
  type NotificationItem,
} from "@/lib/types/services/notificationService";
import { timeAgo } from "@/lib/timeAgo";

function getNotificationText(type: string): string {
  switch (type) {
    case "recipe_liked":
      return "liked your recipe";
    case "recipe_commented":
      return "commented on your recipe";
    case "new_follower":
      return "started following you";
    case "recipe_rated":
      return "rated your recipe";
    default:
      return "";
  }
}

function getNotificationIcon(type: string): string {
  switch (type) {
    case "recipe_liked":
      return "heart";
    case "recipe_commented":
      return "chatbubble";
    case "new_follower":
      return "person-add";
    case "recipe_rated":
      return "star";
    default:
      return "notifications";
  }
}

function getNotificationIconColor(type: string): string {
  switch (type) {
    case "recipe_liked":
      return COLORS.error;
    case "recipe_commented":
      return COLORS.primaryLight;
    case "new_follower":
      return "#2196F3";
    case "recipe_rated":
      return "#F59E0B";
    default:
      return COLORS.textMuted;
  }
}

export default function NotificationsScreen() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const { data } = await fetchNotifications(user.id);
    setNotifications(data);
    setLoading(false);
  }, [user?.id]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`notifications-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          fetchNotifications(user.id).then(({ data }) => setNotifications(data));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const handleTap = async (notification: NotificationItem) => {
    if (!notification.read) {
      await markAsRead(notification.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n))
      );
    }

    if (notification.type === "new_follower") {
      router.push(`/user/${notification.actor_id}`);
    } else if (notification.recipe_id) {
      router.push(`/recipe/${notification.recipe_id}`);
    }
  };

  const handleMarkAllRead = async () => {
    if (!user?.id) return;
    await markAllAsRead(user.id);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        {unreadCount > 0 ? (
          <TouchableOpacity onPress={handleMarkAllRead} style={styles.markReadBtn}>
            <Text style={styles.markReadText}>Mark all read</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 36 }} />
        )}
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={COLORS.primaryLight} size="large" />
        </View>
      ) : notifications.length === 0 ? (
        <View style={styles.centered}>
          <Ionicons name="notifications-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyText}>No notifications yet</Text>
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const actorName =
              [item.actor?.first_name, item.actor?.last_name]
                .filter(Boolean)
                .join(" ") ||
              item.actor?.username ||
              "Someone";

            return (
              <TouchableOpacity
                style={[styles.notificationRow, !item.read && styles.notificationUnread]}
                onPress={() => handleTap(item)}
                activeOpacity={0.7}
              >
                {/* Actor Avatar */}
                <View style={styles.avatarWrapper}>
                  {item.actor?.avatar_url ? (
                    <Image source={{ uri: item.actor.avatar_url }} style={styles.avatar} />
                  ) : (
                    <LinearGradient
                      colors={[COLORS.primary, COLORS.primaryLight]}
                      style={styles.avatar}
                    >
                      <Text style={styles.avatarInitial}>{actorName[0]?.toUpperCase()}</Text>
                    </LinearGradient>
                  )}
                  <View style={[styles.iconBadge, { backgroundColor: getNotificationIconColor(item.type) }]}>
                    <Ionicons name={getNotificationIcon(item.type) as any} size={10} color="#fff" />
                  </View>
                </View>

                {/* Content */}
                <View style={styles.content}>
                  <Text style={styles.text} numberOfLines={2}>
                    <Text style={styles.actorName}>{actorName}</Text>{" "}
                    {getNotificationText(item.type)}
                    {item.recipe?.title ? (
                      <Text style={styles.recipeTitle}> — {item.recipe.title}</Text>
                    ) : null}
                  </Text>
                  <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
                </View>

                {/* Unread dot */}
                {!item.read && <View style={styles.unreadDot} />}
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
  markReadBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.primaryLight,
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
    paddingTop: 8,
    paddingBottom: 100,
  },
  notificationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceBorder,
  },
  notificationUnread: {
    backgroundColor: "rgba(140, 88, 53, 0.04)",
  },
  avatarWrapper: {
    position: "relative",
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
  iconBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: COLORS.background,
  },
  content: {
    flex: 1,
  },
  text: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  actorName: {
    fontWeight: "700",
    color: COLORS.text,
  },
  recipeTitle: {
    color: COLORS.textMuted,
  },
  time: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primaryLight,
  },
});
