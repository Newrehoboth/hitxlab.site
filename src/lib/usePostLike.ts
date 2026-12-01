/**
 * Post Like Hook
 * Similar to useBeatLike pattern
 */

import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./store";
import { useServerFn } from "@tanstack/react-start";
import { likePostFn, unlikePostFn } from "./community.functions";

export function usePostLike(postId: string) {
  const { user } = useAuth();
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);

  const likeFn = useServerFn(likePostFn);
  const unlikeFn = useServerFn(unlikePostFn);

  // Load initial like status and count
  useEffect(() => {
    const loadLikeStatus = async () => {
      try {
        // Get like count
        const { data: post } = await supabase
          .from("community_posts")
          .select("likes_count")
          .eq("id", postId)
          .single();

        if (post) {
          setCount(post.likes_count);
        }

        // Check if user has liked
        if (user) {
          const { data } = await supabase
            .from("community_post_likes")
            .select("id")
            .eq("post_id", postId)
            .eq("user_id", user.id)
            .maybeSingle();

          setLiked(!!data);
        }
      } catch (error) {
        console.error("[usePostLike] Error loading:", error);
      }
    };

    loadLikeStatus();
  }, [postId, user]);

  // Realtime subscription for like count changes
  useEffect(() => {
    const channel = supabase
      .channel(`post-likes-${postId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "community_post_likes",
          filter: `post_id=eq.${postId}`,
        },
        async () => {
          // Reload like count
          const { data } = await supabase
            .from("community_posts")
            .select("likes_count")
            .eq("id", postId)
            .single();

          if (data) {
            setCount(data.likes_count);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [postId]);

  const toggle = async () => {
    if (!user) {
      window.location.href = "/auth?mode=signin";
      return;
    }

    if (busy) return;

    try {
      setBusy(true);

      // Optimistic UI update
      const previousLiked = liked;
      const previousCount = count;

      setLiked(!liked);
      setCount(liked ? count - 1 : count + 1);

      try {
        if (liked) {
          await unlikeFn({ data: { postId } });
        } else {
          await likeFn({ data: { postId } });
        }
      } catch (error: any) {
        // Revert on error
        setLiked(previousLiked);
        setCount(previousCount);
        throw error;
      }
    } catch (error: any) {
      console.error("[usePostLike] Error:", error);
    } finally {
      setBusy(false);
    }
  };

  return {
    liked,
    count,
    busy,
    toggle,
  };
}
