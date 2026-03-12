"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useGameStore } from "@/store/game-store";

export function useGuestAuth() {
  const [isReady, setIsReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const setUserId = useGameStore((s) => s.setUserId);
  const userId = useGameStore((s) => s.userId);

  useEffect(() => {
    const supabase = createClient();

    async function initAuth() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        setAuthError(null);
        setUserId(session.user.id);
        setIsReady(true);
        return;
      }

      const { data, error } = await supabase.auth.signInAnonymously();
      if (error) {
        console.error("Anonymous auth failed:", error);
        setIsReady(true);
        setAuthError("Guest sign-in failed. Please refresh and try again.");
        return;
      }

      if (data.user) {
        setAuthError(null);
        setUserId(data.user.id);
        setIsReady(true);
      }
    }

    initAuth();
  }, [setUserId]);

  return { isReady, userId, authError };
}
