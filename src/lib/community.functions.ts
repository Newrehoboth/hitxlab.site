/**
 * Community Feed - Client-callable server functions
 * These are the API endpoints the frontend calls
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const createPostSchema = z.object({
  content: z.string().min(1).max(5000),
  mediaUrls: z.array(z.string().url()).max(5).optional(),
  beatId: z.string().uuid().optional(),
  tags: z.array(z.string()).optional(),
});

const postIdSchema = z.object({
  postId: z.string().uuid(),
});

const commentSchema = z.object({
  postId: z.string().uuid(),
  content: z.string().min(1).max(2000),
  parentCommentId: z.string().uuid().optional(),
});

/**
 * Create a new post
 */
export const createPostFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(createPostSchema)
  .handler(async ({ data, context }) => {
    console.log("[createPostFn] Handler called");
    console.log("[createPostFn] User ID:", context.userId);
    console.log("[createPostFn] Data:", { 
      contentLength: data.content.length, 
      mediaCount: data.mediaUrls?.length || 0,
      tagsCount: data.tags?.length || 0 
    });
    
    try {
      const { createPost } = await import("./community.server");
      
      const result = await createPost(
        context.userId,
        data.content,
        data.mediaUrls || [],
        context.supabase, // Pass authenticated client
        data.beatId,
        data.tags || []
      );
      
      console.log("[createPostFn] Success:", result.id);
      return result;
    } catch (error: any) {
      console.error("[createPostFn] Error:", error);
      throw error;
    }
  });

/**
 * Delete a post
 */
export const deletePostFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(postIdSchema)
  .handler(async ({ data, context }) => {
    const { deletePost } = await import("./community.server");
    return deletePost(data.postId, context.userId, context.supabase);
  });

/**
 * Like a post
 */
export const likePostFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(postIdSchema)
  .handler(async ({ data, context }) => {
    const { likePost } = await import("./community.server");
    return likePost(data.postId, context.userId, context.supabase);
  });

/**
 * Unlike a post
 */
export const unlikePostFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(postIdSchema)
  .handler(async ({ data, context }) => {
    const { unlikePost } = await import("./community.server");
    return unlikePost(data.postId, context.userId, context.supabase);
  });

/**
 * Create a comment
 */
export const createCommentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(commentSchema)
  .handler(async ({ data, context }) => {
    const { createComment } = await import("./community.server");
    return createComment(
      data.postId,
      context.userId,
      data.content,
      context.supabase,
      data.parentCommentId
    );
  });

/**
 * Delete a comment
 */
export const deleteCommentFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ commentId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { deleteComment } = await import("./community.server");
    return deleteComment(data.commentId, context.userId, context.supabase);
  });

/**
 * Pin/unpin a post (admin only)
 */
export const pinPostFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ postId: z.string().uuid(), pinned: z.boolean() }))
  .handler(async ({ data, context }) => {
    const { pinPost } = await import("./community.server");
    return pinPost(data.postId, context.userId, data.pinned, context.supabase);
  });

/**
 * Get upload URL for media
 */
export const getMediaUploadUrlFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ filename: z.string().min(1).max(255) }))
  .handler(async ({ data, context }) => {
    const { getMediaUploadUrl } = await import("./community.server");
    return getMediaUploadUrl(context.userId, data.filename, context.supabase);
  });
