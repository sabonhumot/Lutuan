import { supabase } from "@/lib/supabase";

export type NotificationType = "recipe_liked" | "recipe_commented" | "new_follower" | "recipe_rated";

export interface NotificationItem {
  id: string;
  user_id: string;
  actor_id: string;
  type: NotificationType;
  recipe_id: string | null;
  read: boolean;
  created_at: string;
  actor?: {
    username: string;
    first_name: string;
    last_name: string;
    avatar_url: string | null;
  };
  recipe?: {
    title: string;
  };
}

export async function createNotification(
  userId: string,
  actorId: string,
  type: NotificationType,
  recipeId?: string
): Promise<void> {
  if (userId === actorId) return;

  await supabase.from("notifications").insert({
    user_id: userId,
    actor_id: actorId,
    type,
    recipe_id: recipeId ?? null,
  });
}

export async function fetchNotifications(
  userId: string
): Promise<{ data: NotificationItem[]; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    if (!data || data.length === 0) return { data: [], error: null };

    const actorIds = [...new Set(data.map((n) => n.actor_id))];
    const recipeIds = [...new Set(data.filter((n) => n.recipe_id).map((n) => n.recipe_id!))];

    const [actorsRes, recipesRes] = await Promise.all([
      supabase.from("users").select("id, username, first_name, last_name, avatar_url").in("id", actorIds),
      recipeIds.length > 0
        ? supabase.from("recipes").select("id, title").in("id", recipeIds)
        : Promise.resolve({ data: [] }),
    ]);

    const actorsMap = new Map(actorsRes.data?.map((a) => [a.id, a]) ?? []);
    const recipesMap = new Map(recipesRes.data?.map((r) => [r.id, r]) ?? []);

    const notifications = data.map((n) => ({
      ...n,
      actor: actorsMap.get(n.actor_id) ?? undefined,
      recipe: n.recipe_id ? recipesMap.get(n.recipe_id) ?? undefined : undefined,
    }));

    return { data: notifications, error: null };
  } catch (err: any) {
    return { data: [], error: err.message ?? "Failed to load notifications" };
  }
}

export async function markAsRead(notificationId: string): Promise<void> {
  await supabase.from("notifications").update({ read: true }).eq("id", notificationId);
}

export async function markAllAsRead(userId: string): Promise<void> {
  await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", userId)
    .eq("read", false);
}

export async function getUnreadCount(userId: string): Promise<number> {
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("read", false);

  return count ?? 0;
}
