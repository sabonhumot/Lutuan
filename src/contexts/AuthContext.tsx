import React, { createContext, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { Profile } from "@/types/database";

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    username: string
  ) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  refreshProfile: () => Promise<void>;
  updateProfile: (updates: Partial<Omit<Profile, "id" | "created_at">>) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
        setLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function fetchProfile(userId: string) {
    try {
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) throw profileError;

      const { data: userData } = await supabase
        .from("users")
        .select("is_admin, verified")
        .eq("id", userId)
        .maybeSingle();

      setProfile({ ...profileData, is_admin: userData?.is_admin ?? false, verified: userData?.verified ?? false });
    } catch (err) {
      console.error("Error fetching profile:", err);
    } finally {
      setLoading(false);
    }
  }

  async function refreshProfile() {
    if (!user) return;
    await fetchProfile(user.id);
  }

  async function signUp(
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    username: string
  ) {
    try {
      const { data: existingUser } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", username)
        .maybeSingle();

      if (existingUser) {
        return { error: "Username already taken" };
      }

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
            first_name: firstName,
            last_name: lastName,
          },
        },
      });

      console.log("Auth signUp result:", { userId: data?.user?.id, hasUser: !!data?.user, error });

      if (error) return { error: error.message };

      // Trigger creates the rows with empty names — now update them with actual data
      if (data.user) {
        await supabase.from("profiles").update({
          first_name: firstName,
          last_name: lastName,
          username,
        }).eq("id", data.user.id);

        await supabase.from("users").update({
          first_name: firstName,
          last_name: lastName,
          username,
        }).eq("id", data.user.id);
      }

      return { error: null };
    } catch {
      return { error: "An unexpected error occurred" };
    }
  }

  async function signIn(email: string, password: string) {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { error: error?.message ?? null };
    } catch {
      return { error: "An unexpected error occurred" };
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  async function resetPassword(email: string) {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email);
      return { error: error?.message ?? null };
    } catch {
      return { error: "An unexpected error occurred" };
    }
  }

  async function updateProfile(
    updates: Partial<Omit<Profile, "id" | "created_at">>
  ) {
    if (!user) return { error: "Not authenticated" };
    try {
      const { error } = await supabase
        .from("profiles")
        .upsert({ id: user.id, ...updates }, { onConflict: "id" });
      if (error) return { error: error.message };

      const userUpdates: Record<string, any> = {};
      if (updates.username !== undefined) userUpdates.username = updates.username;
      if (updates.first_name !== undefined) userUpdates.first_name = updates.first_name;
      if (updates.last_name !== undefined) userUpdates.last_name = updates.last_name;
      if (updates.bio !== undefined) userUpdates.bio = updates.bio;
      if (updates.avatar_url !== undefined) userUpdates.avatar_url = updates.avatar_url;
      if (Object.keys(userUpdates).length > 0) {
        await supabase.from("users").upsert({ id: user.id, ...userUpdates }, { onConflict: "id" });
      }

      await fetchProfile(user.id);
      return { error: null };
    } catch {
      return { error: "An unexpected error occurred" };
    }
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        signUp,
        signIn,
        signOut,
        resetPassword,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
