import { supabase } from "@/lib/supabase";
import { createNotification } from "./notificationService";

/**
 * Checks if the current user is following the target user.
 */
export async function isFollowing(
  followerId: string,
  followingId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("follows")
    .select("id")
    .eq("follower_id", followerId)
    .eq("following_id", followingId)
    .maybeSingle();

  return !!data;
}

/**
 * Toggles follow/unfollow for a target user.
 */
export async function toggleFollow(
  followerId: string,
  followingId: string,
  isCurrentlyFollowing: boolean
): Promise<{ error: string | null; nowFollowing: boolean }> {
  try {
    if (isCurrentlyFollowing) {
      const { error } = await supabase
        .from("follows")
        .delete()
        .eq("follower_id", followerId)
        .eq("following_id", followingId);
      if (error) throw error;
      return { error: null, nowFollowing: false };
    } else {
      const { error } = await supabase
        .from("follows")
        .insert({ follower_id: followerId, following_id: followingId });
      if (error) throw error;
      createNotification(followingId, followerId, "new_follower");
      return { error: null, nowFollowing: true };
    }
  } catch (err: any) {
    return { error: err.message ?? "Failed to update follow status", nowFollowing: isCurrentlyFollowing };
  }
}

/**
 * Fetches follower and following counts for a user.
 */
export async function getFollowCounts(
  userId: string
): Promise<{ followers: number; following: number }> {
  const [followersRes, followingRes] = await Promise.all([
    supabase.from("follows").select("id", { count: "exact", head: true }).eq("following_id", userId),
    supabase.from("follows").select("id", { count: "exact", head: true }).eq("follower_id", userId),
  ]);

  return {
    followers: followersRes.count ?? 0,
    following: followingRes.count ?? 0,
  };
}

/**
 * Fetches the list of user IDs that the current user follows.
 */
export async function getFollowingIds(userId: string): Promise<Set<string>> {
  const { data } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", userId);

  return new Set(data?.map((r) => r.following_id) ?? []);
}

export interface FollowUser {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  verified?: boolean;
}

/**
 * Fetches the list of users following a given user.
 */
export async function getFollowers(userId: string): Promise<FollowUser[]> {
  const { data } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("following_id", userId);

  if (!data || data.length === 0) return [];

  const ids = data.map((r) => r.follower_id);
  const { data: users } = await supabase
    .from("users")
    .select("id, username, first_name, last_name, avatar_url, verified")
    .in("id", ids);

  return users ?? [];
}

/**
 * Fetches the list of users that a given user follows.
 */
export async function getFollowing(userId: string): Promise<FollowUser[]> {
  const { data } = await supabase
    .from("follows")
    .select("following_id")
    .eq("follower_id", userId);

  if (!data || data.length === 0) return [];

  const ids = data.map((r) => r.following_id);
  const { data: users } = await supabase
    .from("users")
    .select("id, username, first_name, last_name, avatar_url, verified")
    .in("id", ids);

  return users ?? [];
}
