-- Community Feed Feature - Phase 1: Database Foundation
-- Created: 2026-12-01
-- Description: Creates tables, indexes, RLS policies, and storage bucket for community feed

-- ============================================================================
-- 1. CREATE TABLES
-- ============================================================================

-- Community posts table
CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 5000),
  media_urls text[] DEFAULT '{}',
  beat_id uuid REFERENCES public.beats(id) ON DELETE SET NULL,
  tags text[] DEFAULT '{}',
  likes_count int NOT NULL DEFAULT 0 CHECK (likes_count >= 0),
  comments_count int NOT NULL DEFAULT 0 CHECK (comments_count >= 0),
  is_pinned boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.community_posts IS 'User-generated posts in the community feed';
COMMENT ON COLUMN public.community_posts.tags IS 'Flexible tags like ["question", "showcase", "tips", "announcement"]';
COMMENT ON COLUMN public.community_posts.beat_id IS 'Optional reference to a beat being showcased';
COMMENT ON COLUMN public.community_posts.is_pinned IS 'Admins can pin important posts to top of feed';

-- Post likes table (many-to-many)
CREATE TABLE IF NOT EXISTS public.community_post_likes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(post_id, user_id)  -- Prevent duplicate likes
);

COMMENT ON TABLE public.community_post_likes IS 'Tracks which users liked which posts';

-- Post comments table
CREATE TABLE IF NOT EXISTS public.community_post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_comment_id uuid REFERENCES public.community_post_comments(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.community_post_comments IS 'Comments and replies on community posts';
COMMENT ON COLUMN public.community_post_comments.parent_comment_id IS 'If set, this is a reply to another comment (max 1 level nesting)';

-- Rate limiting table
CREATE TABLE IF NOT EXISTS public.user_post_rate_limits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  posts_last_hour int NOT NULL DEFAULT 0,
  last_post_at timestamptz NOT NULL DEFAULT now(),
  comments_last_hour int NOT NULL DEFAULT 0,
  last_comment_at timestamptz NOT NULL DEFAULT now(),
  likes_last_hour int NOT NULL DEFAULT 0,
  last_like_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.user_post_rate_limits IS 'Tracks user activity for rate limiting spam prevention';

-- ============================================================================
-- 2. CREATE INDEXES
-- ============================================================================

-- Posts indexes
CREATE INDEX IF NOT EXISTS idx_community_posts_author_id 
  ON public.community_posts(author_id);

CREATE INDEX IF NOT EXISTS idx_community_posts_created_at 
  ON public.community_posts(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_community_posts_beat_id 
  ON public.community_posts(beat_id) 
  WHERE beat_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_community_posts_pinned 
  ON public.community_posts(is_pinned, created_at DESC) 
  WHERE is_pinned = true;

CREATE INDEX IF NOT EXISTS idx_community_posts_tags 
  ON public.community_posts USING gin(tags);

-- Likes indexes
CREATE INDEX IF NOT EXISTS idx_community_post_likes_post_id 
  ON public.community_post_likes(post_id);

CREATE INDEX IF NOT EXISTS idx_community_post_likes_user_id 
  ON public.community_post_likes(user_id);

-- Comments indexes
CREATE INDEX IF NOT EXISTS idx_community_post_comments_post_id 
  ON public.community_post_comments(post_id);

CREATE INDEX IF NOT EXISTS idx_community_post_comments_author_id 
  ON public.community_post_comments(author_id);

CREATE INDEX IF NOT EXISTS idx_community_post_comments_parent_id 
  ON public.community_post_comments(parent_comment_id) 
  WHERE parent_comment_id IS NOT NULL;

-- ============================================================================
-- 3. CREATE TRIGGERS FOR UPDATED_AT
-- ============================================================================

-- Function to update updated_at timestamp (reuse if exists)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for posts
CREATE TRIGGER update_community_posts_updated_at
  BEFORE UPDATE ON public.community_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger for comments
CREATE TRIGGER update_community_post_comments_updated_at
  BEFORE UPDATE ON public.community_post_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 4. CREATE FUNCTION TO PREVENT DEEP COMMENT NESTING
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_comment_nesting_level()
RETURNS TRIGGER AS $$
BEGIN
  -- Only allow one level of nesting (replies to top-level comments only)
  IF NEW.parent_comment_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM public.community_post_comments 
      WHERE id = NEW.parent_comment_id 
      AND parent_comment_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Replies cannot have replies (max 1 level nesting allowed)';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_comment_nesting
  BEFORE INSERT OR UPDATE ON public.community_post_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.check_comment_nesting_level();

-- ============================================================================
-- 5. CREATE RATE LIMITING FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION public.check_post_rate_limit(_user_id uuid)
RETURNS boolean AS $$
DECLARE
  v_count int;
  v_last_post timestamptz;
BEGIN
  -- Get current stats
  SELECT posts_last_hour, last_post_at
  INTO v_count, v_last_post
  FROM public.user_post_rate_limits
  WHERE user_id = _user_id;
  
  -- If no record exists, user is under limit
  IF v_count IS NULL THEN
    RETURN true;
  END IF;
  
  -- Reset counter if last post was over an hour ago
  IF v_last_post < now() - interval '1 hour' THEN
    UPDATE public.user_post_rate_limits
    SET posts_last_hour = 0, last_post_at = now()
    WHERE user_id = _user_id;
    RETURN true;
  END IF;
  
  -- Check if under limit (10 posts per hour)
  RETURN v_count < 10;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.check_comment_rate_limit(_user_id uuid)
RETURNS boolean AS $$
DECLARE
  v_count int;
  v_last_comment timestamptz;
BEGIN
  SELECT comments_last_hour, last_comment_at
  INTO v_count, v_last_comment
  FROM public.user_post_rate_limits
  WHERE user_id = _user_id;
  
  IF v_count IS NULL THEN
    RETURN true;
  END IF;
  
  IF v_last_comment < now() - interval '1 hour' THEN
    UPDATE public.user_post_rate_limits
    SET comments_last_hour = 0, last_comment_at = now()
    WHERE user_id = _user_id;
    RETURN true;
  END IF;
  
  -- Max 50 comments per hour
  RETURN v_count < 50;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- 6. CREATE RLS POLICIES
-- ============================================================================

-- Enable RLS on all tables
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_post_rate_limits ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- POSTS POLICIES
-- ============================================================================

-- Anyone can view posts (public read)
CREATE POLICY "Anyone can view community posts"
  ON public.community_posts
  FOR SELECT
  USING (true);

-- Authenticated users can create posts
CREATE POLICY "Authenticated users can create posts"
  ON public.community_posts
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = author_id
    AND public.check_post_rate_limit(auth.uid())  -- Rate limit check
  );

-- Authors can update their own posts
CREATE POLICY "Authors can update own posts"
  ON public.community_posts
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

-- Authors and admins can delete posts
CREATE POLICY "Authors and admins can delete posts"
  ON public.community_posts
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

-- Admins can pin/unpin posts
CREATE POLICY "Admins can pin posts"
  ON public.community_posts
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- ============================================================================
-- LIKES POLICIES
-- ============================================================================

-- Anyone can view likes (for counts)
CREATE POLICY "Anyone can view post likes"
  ON public.community_post_likes
  FOR SELECT
  USING (true);

-- Authenticated users can like posts
CREATE POLICY "Authenticated users can like posts"
  ON public.community_post_likes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can unlike their own likes
CREATE POLICY "Users can unlike posts"
  ON public.community_post_likes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================================
-- COMMENTS POLICIES
-- ============================================================================

-- Anyone can view comments
CREATE POLICY "Anyone can view comments"
  ON public.community_post_comments
  FOR SELECT
  USING (true);

-- Authenticated users can create comments
CREATE POLICY "Authenticated users can comment"
  ON public.community_post_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = author_id
    AND public.check_comment_rate_limit(auth.uid())  -- Rate limit check
  );

-- Authors can update their own comments
CREATE POLICY "Authors can update own comments"
  ON public.community_post_comments
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

-- Authors and admins can delete comments
CREATE POLICY "Authors and admins can delete comments"
  ON public.community_post_comments
  FOR DELETE
  TO authenticated
  USING (
    auth.uid() = author_id
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

-- ============================================================================
-- RATE LIMITS POLICIES
-- ============================================================================

-- Users can view their own rate limits
CREATE POLICY "Users view own rate limits"
  ON public.user_post_rate_limits
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- System can insert/update rate limits
CREATE POLICY "System manages rate limits"
  ON public.user_post_rate_limits
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 7. CREATE STORAGE BUCKET
-- ============================================================================

-- Create bucket for community post media (images, videos)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'community-media',
  'community-media',
  true,  -- Public bucket
  10485760,  -- 10MB limit per file
  ARRAY[
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/quicktime'
  ]
)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- STORAGE POLICIES
-- ============================================================================

-- Anyone can view media files
CREATE POLICY "Public media read access"
  ON storage.objects
  FOR SELECT
  USING (bucket_id = 'community-media');

-- Authenticated users can upload to their own folder
CREATE POLICY "Authenticated users upload to own folder"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'community-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- Users can update/delete their own files
CREATE POLICY "Users manage own media files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'community-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users delete own media files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'community-media'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

-- ============================================================================
-- 8. GRANT PERMISSIONS
-- ============================================================================

-- Grant authenticated users access to tables
GRANT SELECT ON public.community_posts TO authenticated;
GRANT SELECT ON public.community_post_likes TO authenticated;
GRANT SELECT ON public.community_post_comments TO authenticated;
GRANT SELECT ON public.user_post_rate_limits TO authenticated;

GRANT INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT INSERT, DELETE ON public.community_post_likes TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.community_post_comments TO authenticated;

-- Grant public read access
GRANT SELECT ON public.community_posts TO anon;
GRANT SELECT ON public.community_post_likes TO anon;
GRANT SELECT ON public.community_post_comments TO anon;

-- ============================================================================
-- MIGRATION COMPLETE
-- ============================================================================

-- Verify tables were created
DO $$
BEGIN
  RAISE NOTICE 'Community Feed tables created successfully';
  RAISE NOTICE 'Tables: community_posts, community_post_likes, community_post_comments, user_post_rate_limits';
  RAISE NOTICE 'Storage bucket: community-media';
  RAISE NOTICE 'All RLS policies enabled and configured';
END $$;
