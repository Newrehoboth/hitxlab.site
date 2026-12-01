/**
 * Community Feed - Data fetching hook
 * Follows Hitxlab pattern: useState + useEffect (NOT React Query)
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./store";

export type CommunityPost = {
  id: string;
  author_id: string;
  content: string;
  media_urls: string[];
  beat_id: string | null;
  tags: string[];
  likes_count: number;
  comments_count: number;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  author?: {
    name: string;
    email: string;
  };
  producer_profile?: {
    username: string;
    avatar_url: string | null;
    logo_url?: string | null;
    producer_name: string;
  };
  user_has_liked?: boolean;
};

type FeedFilters = {
  tags?: string[];
  beatId?: string;
  authorId?: string;
};

export function useCommunityFeed(filters?: FeedFilters) {
  const { user } = useAuth();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  const loadPosts = useCallback(async (pageNum: number, append: boolean = false) => {
    try {
      setLoading(true);
      setError(null);

      const limit = 20;
      const offset = pageNum * limit;

      // Build query - simplified to just get posts first
      let query = supabase
        .from("community_posts")
        .select("*")
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      // Apply filters
      if (filters?.tags && filters.tags.length > 0) {
        query = query.overlaps("tags", filters.tags);
      }

      if (filters?.beatId) {
        query = query.eq("beat_id", filters.beatId);
      }

      if (filters?.authorId) {
        query = query.eq("author_id", filters.authorId);
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        console.error("[useCommunityFeed] Fetch error:", fetchError);
        throw new Error(fetchError.message);
      }

      const fetchedPosts = data || [];
      console.log("[useCommunityFeed] Fetched posts:", fetchedPosts.length);

      // Fetch author profiles separately
      if (fetchedPosts.length > 0) {
        const authorIds = fetchedPosts.map((p: any) => p.author_id);
        
        // Get profiles
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, name, email")
          .in("id", authorIds);

        console.log("[useCommunityFeed] Profiles fetched:", profiles?.length || 0);

        // Get producer profiles  
        const { data: producerProfiles } = await supabase
          .from("producer_profiles")
          .select("user_id, username, avatar_url, logo_url, producer_name")
          .in("user_id", authorIds);

        console.log("[useCommunityFeed] Producer profiles fetched:", producerProfiles?.length || 0);

        // Map to posts
        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        const producerMap = new Map(producerProfiles?.map(p => [p.user_id, p]) || []);

        fetchedPosts.forEach((post: any) => {
          post.author = profileMap.get(post.author_id);
          post.producer_profile = producerMap.get(post.author_id);
        });
      }

      // Check if user has liked each post
      if (user && fetchedPosts.length > 0) {
        try {
          const postIds = fetchedPosts.map((p: any) => p.id);
          const { data: likes } = await supabase
            .from("community_post_likes")
            .select("post_id")
            .in("post_id", postIds)
            .eq("user_id", user.id);

          const likedPostIds = new Set(likes?.map(l => l.post_id) || []);

          fetchedPosts.forEach((post: any) => {
            post.user_has_liked = likedPostIds.has(post.id);
          });
        } catch (err) {
          console.error("[useCommunityFeed] Error checking likes:", err);
          // Don't fail the whole load if likes check fails
        }
      }

      if (append) {
        setPosts(prev => [...prev, ...fetchedPosts]);
      } else {
        setPosts(fetchedPosts);
      }

      setHasMore(fetchedPosts.length === limit);
    } catch (err: any) {
      console.error("[useCommunityFeed] Error:", err);
      setError(err.message);
      // Set empty posts on error so page doesn't crash
      if (!append) {
        setPosts([]);
      }
    } finally {
      setLoading(false);
    }
  }, [filters, user]);

  useEffect(() => {
    loadPosts(0, false);
  }, [loadPosts]);

  const loadMore = useCallback(() => {
    const nextPage = page + 1;
    setPage(nextPage);
    loadPosts(nextPage, true);
  }, [page, loadPosts]);

  const refresh = useCallback(() => {
    setPage(0);
    loadPosts(0, false);
  }, [loadPosts]);

  // Realtime subscription for new posts
  useEffect(() => {
    const channel = supabase
      .channel("community-posts")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_posts",
        },
        (payload) => {
          // Add new post to top of feed
          const newPost = payload.new as any;
          setPosts(prev => [newPost, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return {
    posts,
    loading,
    error,
    hasMore,
    loadMore,
    refresh,
  };
}
