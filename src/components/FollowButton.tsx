import { useState, useEffect } from "react";
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "@/constants/theme";
import { toggleFollow } from "@/lib/types/services/followService";

interface FollowButtonProps {
  currentUserId: string;
  targetUserId: string;
  initialFollowing?: boolean;
  onToggle?: (nowFollowing: boolean) => void;
  compact?: boolean;
}

export default function FollowButton({
  currentUserId,
  targetUserId,
  initialFollowing = false,
  onToggle,
  compact = false,
}: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(initialFollowing);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setIsFollowing(initialFollowing);
  }, [initialFollowing]);

  const handlePress = async () => {
    if (loading || currentUserId === targetUserId) return;
    setLoading(true);

    const prev = isFollowing;
    setIsFollowing(!isFollowing);

    const { error, nowFollowing } = await toggleFollow(currentUserId, targetUserId, prev);

    if (error) {
      setIsFollowing(prev);
    } else {
      setIsFollowing(nowFollowing);
      onToggle?.(nowFollowing);
    }

    setLoading(false);
  };

  if (currentUserId === targetUserId) return null;

  return (
    <TouchableOpacity
      style={[
        styles.button,
        compact && styles.buttonCompact,
        isFollowing ? styles.followingButton : styles.followButton,
      ]}
      onPress={handlePress}
      disabled={loading}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator size="small" color={isFollowing ? COLORS.textSecondary : "#fff"} />
      ) : (
        <>
          <Ionicons
            name={isFollowing ? "checkmark" : "person-add-outline"}
            size={compact ? 14 : 16}
            color={isFollowing ? COLORS.textSecondary : "#fff"}
          />
          <Text
            style={[
              styles.text,
              compact && styles.textCompact,
              isFollowing ? styles.followingText : styles.followText,
            ]}
          >
            {isFollowing ? "Following" : "Follow"}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
  },
  buttonCompact: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
    gap: 4,
  },
  followButton: {
    backgroundColor: COLORS.primary,
  },
  followingButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceBorder,
  },
  text: {
    fontSize: 14,
    fontWeight: "700",
  },
  textCompact: {
    fontSize: 12,
  },
  followText: {
    color: "#fff",
  },
  followingText: {
    color: COLORS.textSecondary,
  },
});
