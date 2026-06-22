import { supabase } from "@/lib/supabase";
import { createNotification } from "./notificationService";

export interface RecipeAuthor {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  verified?: boolean;
}

export interface RecipeFeedItem {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  difficulty: string;
  cooking_time: number;
  servings: number;
  image_url: string | null;
  created_at: string;
  author: RecipeAuthor | null;
  likes_count: number;
  comments_count: number;
  is_liked: boolean;
  is_saved: boolean;
  avg_rating: number;
  rating_count: number;
  user_rating: number;
}

export interface IngredientItem {
  id: string;
  recipe_id: string;
  ingredient: string;
  quantity: string | null;
}

export interface InstructionStep {
  id: string;
  recipe_id: string;
  step_number: number;
  instruction: string;
}

export interface CommentAuthor {
  username: string;
  first_name: string;
  last_name: string;
  avatar_url: string | null;
  verified?: boolean;
}

export interface CommentItem {
  id: string;
  recipe_id: string;
  user_id: string;
  comment: string;
  created_at: string;
  author: CommentAuthor | null;
}

function normalizeCommentAuthor(
  author: CommentAuthor | CommentAuthor[] | null | undefined
): CommentAuthor | null {
  if (!author) return null;
  return Array.isArray(author) ? author[0] ?? null : author;
}

async function fetchAuthors(
  userIds: string[]
): Promise<Map<string, RecipeAuthor>> {
  const uniqueIds = [...new Set(userIds)];
  if (uniqueIds.length === 0) return new Map();

  const { data } = await supabase
    .from("users")
    .select("id, username, first_name, last_name, avatar_url, verified")
    .in("id", uniqueIds);

  const map = new Map<string, RecipeAuthor>();
  if (data) {
    data.forEach((p: any) => map.set(p.id, p));
  }
  return map;
}

/**
 * Fetches all recipes for the home feed, including likes count, comments count,
 * author details, and whether the current user has liked or saved them.
 */
export async function fetchRecipes(
  currentUserId: string | undefined,
  sortBy: "latest" | "most_liked" | "recommended"
): Promise<{ data: RecipeFeedItem[]; error: string | null }> {
  try {
    // 1. Fetch all recipes with likes/comments counts
    const { data: recipesData, error: recipesError } = await supabase
      .from("recipes")
      .select(`
        *,
        likes (count),
        comments (count)
      `);

    if (recipesError) throw recipesError;
    if (!recipesData) return { data: [], error: null };

    // 2. Fetch authors from users table
    const userIds = recipesData.map((r: any) => r.user_id).filter(Boolean);
    const authorsMap = await fetchAuthors(userIds);

    // 3. Fetch liked/saved state + recommended categories
    const likedRecipeIds = new Set<string>();
    const savedRecipeIds = new Set<string>();
    const likedCategoriesFrequency: Record<string, number> = {};

    const recipeIds = recipesData.map((r: any) => r.id);
    const ratingsMap = await fetchRatings(recipeIds, currentUserId);

    if (currentUserId) {
      const { data: likesData } = await supabase
        .from("likes")
        .select("recipe_id")
        .eq("user_id", currentUserId);

      if (likesData) {
        likesData.forEach((l) => likedRecipeIds.add(l.recipe_id));
      }

      const { data: savesData } = await supabase
        .from("saved_recipes")
        .select("recipe_id")
        .eq("user_id", currentUserId);

      if (savesData) {
        savesData.forEach((s) => savedRecipeIds.add(s.recipe_id));
      }

      if (sortBy === "recommended" && likesData && likesData.length > 0) {
        const likedIds = likesData.map((l) => l.recipe_id);
        const { data: categoriesData } = await supabase
          .from("recipes")
          .select("category")
          .in("id", likedIds);

        if (categoriesData) {
          categoriesData.forEach((r) => {
            if (r.category) {
              likedCategoriesFrequency[r.category] = (likedCategoriesFrequency[r.category] || 0) + 1;
            }
          });
        }
      }
    }

    // 4. Map to RecipeFeedItem
    const mappedItems: RecipeFeedItem[] = recipesData.map((item: any) => {
      const likesCount = item.likes?.[0]?.count ?? item.likes?.count ?? 0;
      const commentsCount = item.comments?.[0]?.count ?? item.comments?.count ?? 0;
      const ratings = ratingsMap.get(item.id) ?? { avg: 0, count: 0, userRating: 0 };

      return {
        id: item.id,
        user_id: item.user_id,
        title: item.title ?? "Untitled Recipe",
        description: item.description ?? "",
        category: item.category ?? "General",
        difficulty: item.difficulty ?? "Medium",
        cooking_time: item.cooking_time ?? 0,
        servings: item.servings ?? 1,
        image_url: item.image_url,
        created_at: item.created_at,
        author: authorsMap.get(item.user_id) ?? null,
        likes_count: likesCount,
        comments_count: commentsCount,
        is_liked: likedRecipeIds.has(item.id),
        is_saved: savedRecipeIds.has(item.id),
        avg_rating: ratings.avg,
        rating_count: ratings.count,
        user_rating: ratings.userRating,
      };
    });

    // 5. Sort
    if (sortBy === "latest") {
      mappedItems.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    } else if (sortBy === "most_liked") {
      mappedItems.sort((a, b) => b.likes_count - a.likes_count);
    } else if (sortBy === "recommended") {
      mappedItems.sort((a, b) => {
        const freqA = likedCategoriesFrequency[a.category] || 0;
        const freqB = likedCategoriesFrequency[b.category] || 0;
        if (freqA !== freqB) return freqB - freqA;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    }

    return { data: mappedItems, error: null };
  } catch (err: any) {
    console.error("Error fetching recipes:", err);
    return { data: [], error: err.message ?? "An unexpected error occurred" };
  }
}

/**
 * Toggles the liked state of a recipe for a user.
 */
export async function toggleLikeRecipe(
  recipeId: string,
  userId: string,
  isCurrentlyLiked: boolean,
  recipeOwnerId?: string
): Promise<{ error: string | null }> {
  try {
    if (isCurrentlyLiked) {
      const { error } = await supabase
        .from("likes")
        .delete()
        .eq("recipe_id", recipeId)
        .eq("user_id", userId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("likes")
        .insert({
          recipe_id: recipeId,
          user_id: userId,
        });
      if (error) throw error;
      if (recipeOwnerId) {
        createNotification(recipeOwnerId, userId, "recipe_liked", recipeId);
      }
    }
    return { error: null };
  } catch (err: any) {
    console.error("Error toggling like:", err);
    return { error: err.message ?? "Failed to update like status" };
  }
}

/**
 * Toggles the saved state of a recipe for a user.
 */
export async function toggleSaveRecipe(
  recipeId: string,
  userId: string,
  isCurrentlySaved: boolean
): Promise<{ error: string | null }> {
  try {
    if (isCurrentlySaved) {
      const { error } = await supabase
        .from("saved_recipes")
        .delete()
        .eq("recipe_id", recipeId)
        .eq("user_id", userId);
      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("saved_recipes")
        .insert({
          recipe_id: recipeId,
          user_id: userId,
        });
      if (error) throw error;
    }
    return { error: null };
  } catch (err: any) {
    console.error("Error toggling save:", err);
    return { error: err.message ?? "Failed to update saved status" };
  }
}

/**
 * Fetches all details for a single recipe, including ingredients, instructions,
 * comments, and user liked/saved states.
 */
export async function fetchRecipeDetails(
  recipeId: string,
  currentUserId: string | undefined
): Promise<{
  recipe: RecipeFeedItem | null;
  ingredients: IngredientItem[];
  instructions: InstructionStep[];
  comments: CommentItem[];
  error: string | null;
}> {
  try {
    // 1. Fetch recipe
    const { data: recipeData, error: recipeError } = await supabase
      .from("recipes")
      .select(`
        *,
        likes (count),
        comments (count)
      `)
      .eq("id", recipeId)
      .single();

    if (recipeError) throw recipeError;
    if (!recipeData) return { recipe: null, ingredients: [], instructions: [], comments: [], error: "Recipe not found" };

    // 2. Fetch author from users table
    const authorsMap = await fetchAuthors([recipeData.user_id]);

    // 3. Fetch liked/saved states
    let isLiked = false;
    let isSaved = false;

    if (currentUserId) {
      const { data: likeData } = await supabase
        .from("likes")
        .select("id")
        .eq("recipe_id", recipeId)
        .eq("user_id", currentUserId)
        .maybeSingle();
      
      isLiked = !!likeData;

      const { data: saveData } = await supabase
        .from("saved_recipes")
        .select("created_at")
        .eq("recipe_id", recipeId)
        .eq("user_id", currentUserId)
        .maybeSingle();

      isSaved = !!saveData;
    }

    const likesCount = recipeData.likes?.[0]?.count ?? recipeData.likes?.count ?? 0;
    const commentsCount = recipeData.comments?.[0]?.count ?? recipeData.comments?.count ?? 0;

    const ratingsData = await fetchRatings([recipeId], currentUserId);
    const ratings = ratingsData.get(recipeId) ?? { avg: 0, count: 0, userRating: 0 };

    const recipe: RecipeFeedItem = {
      id: recipeData.id,
      user_id: recipeData.user_id,
      title: recipeData.title ?? "Untitled Recipe",
      description: recipeData.description ?? "",
      category: recipeData.category ?? "General",
      difficulty: recipeData.difficulty ?? "Medium",
      cooking_time: recipeData.cooking_time ?? 0,
      servings: recipeData.servings ?? 1,
      image_url: recipeData.image_url,
      created_at: recipeData.created_at,
        author: authorsMap.get(recipeData.user_id) ?? null,
      likes_count: likesCount,
      comments_count: commentsCount,
      is_liked: isLiked,
      is_saved: isSaved,
      avg_rating: ratings.avg,
      rating_count: ratings.count,
      user_rating: ratings.userRating,
    };

    // 3. Fetch ingredients
    const { data: ingredientsData, error: ingError } = await supabase
      .from("ingredients")
      .select("*")
      .eq("recipe_id", recipeId);

    if (ingError) throw ingError;

    // 4. Fetch instructions (ordered by step number)
    const { data: instructionsData, error: instError } = await supabase
      .from("instructions")
      .select("*")
      .eq("recipe_id", recipeId)
      .order("step_number", { ascending: true });

    if (instError) throw instError;

    // 5. Fetch comments (ordered by created_at DESC)
    const { data: commentsData, error: commError } = await supabase
      .from("comments")
      .select(`
        id,
        recipe_id,
        user_id,
        comment,
        created_at
      `)
      .eq("recipe_id", recipeId)
      .order("created_at", { ascending: false });

    if (commError) throw commError;

    // 6. Fetch comment authors from users table
    const commentUserIds = (commentsData || []).map((c: any) => c.user_id).filter(Boolean);
    const commentAuthorsMap = await fetchAuthors(commentUserIds);

    const comments: CommentItem[] = (commentsData || []).map((c: any) => ({
      id: c.id,
      recipe_id: c.recipe_id,
      user_id: c.user_id,
      comment: c.comment,
      created_at: c.created_at,
      author: commentAuthorsMap.get(c.user_id) ?? null,
    }));

    return {
      recipe,
      ingredients: ingredientsData || [],
      instructions: instructionsData || [],
      comments,
      error: null,
    };
  } catch (err: any) {
    console.error("Error fetching recipe details:", err);
    return {
      recipe: null,
      ingredients: [],
      instructions: [],
      comments: [],
      error: err.message ?? "Failed to load recipe details",
    };
  }
}

/**
 * Adds a comment to a recipe.
 */
export async function addComment(
  recipeId: string,
  userId: string,
  comment: string,
  recipeOwnerId?: string
): Promise<{ data: CommentItem | null; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from("comments")
      .insert({
        recipe_id: recipeId,
        user_id: userId,
        comment: comment,
      })
      .select(`
        id,
        recipe_id,
        user_id,
        comment,
        created_at
      `)
      .single();

    if (error) throw error;

    const authorsMap = await fetchAuthors([data.user_id]);

    const mappedComment: CommentItem = {
      id: data.id,
      recipe_id: data.recipe_id,
      user_id: data.user_id,
      comment: data.comment,
      created_at: data.created_at,
      author: authorsMap.get(data.user_id) ?? null,
    };

    if (recipeOwnerId) {
      createNotification(recipeOwnerId, userId, "recipe_commented", recipeId);
    }

    return { data: mappedComment, error: null };
  } catch (err: any) {
    console.error("Error adding comment:", err);
    return { data: null, error: err.message ?? "Failed to post comment" };
  }
}

/**
 * Searches recipes by title, category, or author username/name.
 * Optionally filters by a list of categories.
 */
export async function searchRecipes(
  query: string,
  categoryFilter: string | null,
  currentUserId: string | undefined
): Promise<{ data: RecipeFeedItem[]; error: string | null }> {
  try {
    let recipesQuery = supabase
      .from("recipes")
      .select(`
        *,
        likes (count),
        comments (count)
      `);

    // Category filter
    if (categoryFilter) {
      recipesQuery = recipesQuery.eq("category", categoryFilter);
    }

    // Text search across title and description
    if (query.trim()) {
      const q = query.trim();
      recipesQuery = recipesQuery.or(`title.ilike.%${q}%,description.ilike.%${q}%,category.ilike.%${q}%`);
    }

    const { data: recipesData, error: recipesError } = await recipesQuery;
    if (recipesError) throw recipesError;
    if (!recipesData) return { data: [], error: null };

    // Fetch authors
    const userIds = recipesData.map((r: any) => r.user_id).filter(Boolean);
    const authorsMap = await fetchAuthors(userIds);

    // If searching by author name, filter further
    let filtered = recipesData;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      filtered = recipesData.filter((r: any) => {
        const author = authorsMap.get(r.user_id);
        const authorName = author
          ? [author.first_name, author.last_name, author.username].filter(Boolean).join(" ").toLowerCase()
          : "";
        const title = (r.title || "").toLowerCase();
        const desc = (r.description || "").toLowerCase();
        const cat = (r.category || "").toLowerCase();
        return title.includes(q) || desc.includes(q) || cat.includes(q) || authorName.includes(q);
      });
    }

    // Fetch liked/saved state
    const likedRecipeIds = new Set<string>();
    const savedRecipeIds = new Set<string>();
    const searchRecipeIds = filtered.map((r: any) => r.id);
    const searchRatingsMap = await fetchRatings(searchRecipeIds, currentUserId);

    if (currentUserId) {
      const { data: likesData } = await supabase
        .from("likes")
        .select("recipe_id")
        .eq("user_id", currentUserId);
      if (likesData) likesData.forEach((l) => likedRecipeIds.add(l.recipe_id));

      const { data: savesData } = await supabase
        .from("saved_recipes")
        .select("recipe_id")
        .eq("user_id", currentUserId);
      if (savesData) savesData.forEach((s) => savedRecipeIds.add(s.recipe_id));
    }

    const items: RecipeFeedItem[] = filtered.map((item: any) => {
      const ratings = searchRatingsMap.get(item.id) ?? { avg: 0, count: 0, userRating: 0 };
      return {
        id: item.id,
        user_id: item.user_id,
        title: item.title ?? "Untitled Recipe",
        description: item.description ?? "",
        category: item.category ?? "General",
        difficulty: item.difficulty ?? "Medium",
        cooking_time: item.cooking_time ?? 0,
        servings: item.servings ?? 1,
        image_url: item.image_url,
        created_at: item.created_at,
        author: authorsMap.get(item.user_id) ?? null,
        likes_count: item.likes?.[0]?.count ?? item.likes?.count ?? 0,
        comments_count: item.comments?.[0]?.count ?? item.comments?.count ?? 0,
        is_liked: likedRecipeIds.has(item.id),
        is_saved: savedRecipeIds.has(item.id),
        avg_rating: ratings.avg,
        rating_count: ratings.count,
        user_rating: ratings.userRating,
      };
    });

    return { data: items, error: null };
  } catch (err: any) {
    console.error("Error searching recipes:", err);
    return { data: [], error: err.message ?? "Search failed" };
  }
}

/**
 * Fetches all saved recipes for a user.
 */
export async function fetchSavedRecipes(
  userId: string
): Promise<{ data: RecipeFeedItem[]; error: string | null }> {
  try {
    const { data: savedData, error: savedError } = await supabase
      .from("saved_recipes")
      .select("recipe_id")
      .eq("user_id", userId);

    if (savedError) throw savedError;
    if (!savedData || savedData.length === 0) return { data: [], error: null };

    const recipeIds = savedData.map((s) => s.recipe_id);

    const { data: recipesData, error: recipesError } = await supabase
      .from("recipes")
      .select(`
        *,
        likes (count),
        comments (count)
      `)
      .in("id", recipeIds);

    if (recipesError) throw recipesError;
    if (!recipesData) return { data: [], error: null };

    const userIds = [...new Set(recipesData.map((r: any) => r.user_id).filter(Boolean))];
    const authorsMap = await fetchAuthors(userIds);

    const recipeIdList = recipesData.map((r: any) => r.id);
    const ratingsMap = await fetchRatings(recipeIdList, userId);

    const items: RecipeFeedItem[] = recipesData.map((item: any) => {
      const ratings = ratingsMap.get(item.id) ?? { avg: 0, count: 0, userRating: 0 };
      return {
        id: item.id,
        user_id: item.user_id,
        title: item.title ?? "Untitled Recipe",
        description: item.description ?? "",
        category: item.category ?? "General",
        difficulty: item.difficulty ?? "Medium",
        cooking_time: item.cooking_time ?? 0,
        servings: item.servings ?? 1,
        image_url: item.image_url,
        created_at: item.created_at,
        author: authorsMap.get(item.user_id) ?? null,
        likes_count: item.likes?.[0]?.count ?? item.likes?.count ?? 0,
        comments_count: item.comments?.[0]?.count ?? item.comments?.count ?? 0,
        is_liked: false,
        is_saved: true,
        avg_rating: ratings.avg,
        rating_count: ratings.count,
        user_rating: ratings.userRating,
      };
    });

    return { data: items, error: null };
  } catch (err: any) {
    console.error("Error fetching saved recipes:", err);
    return { data: [], error: err.message ?? "Failed to load saved recipes" };
  }
}

/**
 * Searches users by username, first_name, or last_name.
 */
export async function searchUsers(
  query: string
): Promise<{ data: { id: string; username: string; first_name: string; last_name: string; avatar_url: string | null }[]; error: string | null }> {
  try {
    if (!query.trim()) return { data: [], error: null };
    const q = query.trim();
    const { data, error } = await supabase
      .from("users")
      .select("id, username, first_name, last_name, avatar_url, verified")
      .or(`username.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`)
      .limit(20);

    if (error) throw error;
    return { data: data ?? [], error: null };
  } catch (err: any) {
    return { data: [], error: err.message ?? "Search failed" };
  }
}

/**
 * Edits an existing comment.
 */
export async function editComment(
  commentId: string,
  newText: string
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase
      .from("comments")
      .update({ comment: newText })
      .eq("id", commentId);
    if (error) throw error;
    return { error: null };
  } catch (err: any) {
    return { error: err.message ?? "Failed to edit comment" };
  }
}

/**
 * Deletes a comment.
 */
export async function deleteComment(
  commentId: string
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase
      .from("comments")
      .delete()
      .eq("id", commentId);
    if (error) throw error;
    return { error: null };
  } catch (err: any) {
    return { error: err.message ?? "Failed to delete comment" };
  }
}

export async function updateRecipe(
  recipeId: string,
  updates: {
    title?: string;
    description?: string;
    category?: string;
    difficulty?: string;
    cooking_time?: number;
    servings?: number;
    image_url?: string | null;
  },
  ingredients?: string[],
  instructions?: string[]
): Promise<{ error: string | null }> {
  try {
    const { error: recipeError } = await supabase
      .from("recipes")
      .update(updates)
      .eq("id", recipeId);
    if (recipeError) throw recipeError;

    if (ingredients) {
      await supabase.from("ingredients").delete().eq("recipe_id", recipeId);
      const rows = ingredients.filter((i) => i.trim()).map((ing) => ({
        recipe_id: recipeId,
        ingredient: ing.trim(),
        quantity: null,
      }));
      if (rows.length > 0) {
        const { error: ingError } = await supabase.from("ingredients").insert(rows);
        if (ingError) throw ingError;
      }
    }

    if (instructions) {
      await supabase.from("instructions").delete().eq("recipe_id", recipeId);
      const rows = instructions.filter((i) => i.trim()).map((inst, i) => ({
        recipe_id: recipeId,
        step_number: i + 1,
        instruction: inst.trim(),
      }));
      if (rows.length > 0) {
        const { error: instError } = await supabase.from("instructions").insert(rows);
        if (instError) throw instError;
      }
    }

    return { error: null };
  } catch (err: any) {
    return { error: err.message ?? "Failed to update recipe" };
  }
}

export async function deleteRecipe(
  recipeId: string
): Promise<{ error: string | null }> {
  try {
    await supabase.from("ingredients").delete().eq("recipe_id", recipeId);
    await supabase.from("instructions").delete().eq("recipe_id", recipeId);
    await supabase.from("comments").delete().eq("recipe_id", recipeId);
    await supabase.from("likes").delete().eq("recipe_id", recipeId);
    await supabase.from("saved_recipes").delete().eq("recipe_id", recipeId);
    await supabase.from("ratings").delete().eq("recipe_id", recipeId);

    const { error } = await supabase.from("recipes").delete().eq("id", recipeId);
    if (error) throw error;
    return { error: null };
  } catch (err: any) {
    return { error: err.message ?? "Failed to delete recipe" };
  }
}

export async function submitRating(
  recipeId: string,
  userId: string,
  rating: number
): Promise<{ error: string | null }> {
  try {
    const { error } = await supabase
      .from("ratings")
      .upsert(
        { recipe_id: recipeId, user_id: userId, rating },
        { onConflict: "user_id,recipe_id" }
      );
    if (error) throw error;
    return { error: null };
  } catch (err: any) {
    return { error: err.message ?? "Failed to submit rating" };
  }
}

export async function fetchRatings(
  recipeIds: string[],
  currentUserId?: string
): Promise<Map<string, { avg: number; count: number; userRating: number }>> {
  const result = new Map<string, { avg: number; count: number; userRating: number }>();

  if (recipeIds.length === 0) return result;

  const { data } = await supabase
    .from("ratings")
    .select("recipe_id, rating, user_id")
    .in("recipe_id", recipeIds);

  if (!data || data.length === 0) {
    recipeIds.forEach((id) => result.set(id, { avg: 0, count: 0, userRating: 0 }));
    return result;
  }

  const grouped: Record<string, { total: number; count: number; userRating: number }> = {};
  for (const r of data) {
    if (!grouped[r.recipe_id]) grouped[r.recipe_id] = { total: 0, count: 0, userRating: 0 };
    grouped[r.recipe_id].total += r.rating;
    grouped[r.recipe_id].count += 1;
    if (currentUserId && r.user_id === currentUserId) {
      grouped[r.recipe_id].userRating = r.rating;
    }
  }

  for (const id of recipeIds) {
    const g = grouped[id];
    result.set(id, {
      avg: g ? Math.round((g.total / g.count) * 10) / 10 : 0,
      count: g?.count ?? 0,
      userRating: g?.userRating ?? 0,
    });
  }

  return result;
}

export type RatingBreakdown = { star: number; count: number; percentage: number }[];

export async function fetchRatingBreakdown(
  recipeId: string
): Promise<{ data: RatingBreakdown; error: string | null }> {
  try {
    const { data, error } = await supabase
      .from("ratings")
      .select("rating")
      .eq("recipe_id", recipeId);

    if (error) throw error;

    const total = data?.length ?? 0;
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (data) {
      for (const r of data) {
        counts[r.rating] = (counts[r.rating] || 0) + 1;
      }
    }

    const breakdown: RatingBreakdown = [1, 2, 3, 4, 5].map((star) => ({
      star,
      count: counts[star],
      percentage: total > 0 ? Math.round((counts[star] / total) * 100) : 0,
    }));

    return { data: breakdown, error: null };
  } catch (err: any) {
    return { data: [], error: err.message ?? "Failed to load ratings" };
  }
}

