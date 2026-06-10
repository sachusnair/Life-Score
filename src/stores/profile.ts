"use client";

import { create } from "zustand";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

interface ProfileState {
  profile: Profile | null;
  loading: boolean;
  fetch: () => Promise<void>;
  setProfile: (profile: Profile) => void;
}

export const useProfileStore = create<ProfileState>((set) => ({
  profile: null,
  loading: true,
  fetch: async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      set({ profile: null, loading: false });
      return;
    }
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single<Profile>();
    set({ profile: data ?? null, loading: false });
  },
  setProfile: (profile) => set({ profile }),
}));
