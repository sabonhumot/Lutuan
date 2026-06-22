export interface Profile {
  id: string;
  username: string;
  first_name: string;
  last_name: string;
  bio: string;
  avatar_url: string | null;
  favorite_cuisine: string;
  created_at: string;
  verified?: boolean;
  is_admin?: boolean;
  recipe_count?: number;
  followers?: number;
  following?: number;
}

export interface Recipe {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  cooking_time: number;
  servings: number;
  difficulty: "Easy" | "Medium" | "Hard";
  ingredients: string[];
  instructions: string[];
  image_url: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
  profiles?: Profile;
  likes_count?: number;
  comments_count?: number;
  is_liked?: boolean;
  is_saved?: boolean;
}

export interface Comment {
  id: string;
  recipe_id: string;
  user_id: string;
  content: string;
  created_at: string;
  profiles?: Profile;
}

export interface Like {
  id: string;
  recipe_id: string;
  user_id: string;
  created_at: string;
}

export interface SavedRecipe {
  id: string;
  recipe_id: string;
  user_id: string;
  created_at: string;
  recipes?: Recipe;
}

export type Category =
  | "Filipino"
  | "Italian"
  | "Japanese"
  | "Korean"
  | "Chinese"
  | "American"
  | "Breakfast"
  | "Lunch"
  | "Dinner"
  | "Dessert"
  | "Snacks"
  | "Drinks"
  | "Vegetarian"
  | "Vegan"
  | "Seafood"
  | "Chicken"
  | "Beef"
  | "Pasta"
  | "Rice Meals"
  | "Healthy";

export const CATEGORIES: Category[] = [
  "Filipino",
  "Italian",
  "Japanese",
  "Korean",
  "Chinese",
  "American",
  "Breakfast",
  "Lunch",
  "Dinner",
  "Dessert",
  "Snacks",
  "Drinks",
  "Vegetarian",
  "Vegan",
  "Seafood",
  "Chicken",
  "Beef",
  "Pasta",
  "Rice Meals",
  "Healthy",
];

export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;
