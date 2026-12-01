-- Fix RLS policy for community_posts
-- Remove rate limit check from INSERT policy (handle in app code instead)

-- Drop the existing INSERT policy
DROP POLICY IF EXISTS "Authenticated users can create posts" ON public.community_posts;

-- Create new INSERT policy without rate limit check in RLS
CREATE POLICY "Authenticated users can create posts"
  ON public.community_posts
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = author_id);

-- Note: Rate limiting is now handled in application code (community.server.ts)
-- This is more flexible and provides better error messages
