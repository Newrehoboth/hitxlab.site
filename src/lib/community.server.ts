/**
 * Community Feed - Server-side logic
 * Business logic, security checks, and database operations
 */

import { sanitizePostContent, isLikelySpam, validatePostContent } from "./sanitize";

/**
 * Check if user is admin (reuse existing pattern)
 */
export async function isAdminUser(userId: string, supabase: any): Promise<boolean> {
  if (!userId) return false;
  
  try {
    const { data: profile } = await supabase
      .from("profiles")
      .select("email, account_type")
      .eq("id", userId)
      .maybeSingle();

    if (profile?.email?.toLowerCase() === "hixlabadmin@gmail.com") return true;

    // Check user_roles table
    const { data } = await supabase.rpc("has_role", { 
      _user_id: userId, 
      _role: "admin" 
    });
    
    return Boolean(data);
  } catch (error) {
    console.error("[isAdminUser] Error:", error);
    return false;
  }
}

/**
 * Create a new community post
 */
export async function createPost(
  userId: string,
  content: string,
  mediaUrls: string[],
  supabase: any,
  beatId?: string,
  tags?: string[]
) {
  console.log("[createPost] Starting with userId:", userId);
  console.log("[createPost] Content length:", content.length);
  
  // Validate content
  const validation = validatePostContent(content);
  if (!validation.valid) {
    console.error("[createPost] Validation failed:", validation.error);
    throw new Error(validation.error);
  }

  // Sanitize content
  const sanitized = sanitizePostContent(content);
  console.log("[createPost] Content sanitized");

  // Check for spam
  if (isLikelySpam(sanitized)) {
    console.error("[createPost] Content flagged as spam");
    throw new Error("This post appears to be spam");
  }

  // Check rate limit (non-blocking)
  try {
    const { data: rateLimitOk, error: rateLimitError } = await supabase.rpc("check_post_rate_limit", {
      _user_id: userId,
    });

    if (rateLimitError) {
      console.error("[createPost] Rate limit check error:", rateLimitError);
    } else if (rateLimitOk === false) {
      throw new Error("You're posting too fast. Please wait a moment before posting again.");
    }
  } catch (err) {
    console.error("[createPost] Rate limit check failed:", err);
  }

  // Create post using authenticated user's client (respects RLS)
  console.log("[createPost] Attempting to insert post into database...");
  const { data: post, error } = await supabase
    .from("community_posts")
    .insert({
      author_id: userId,
      content: sanitized,
      media_urls: mediaUrls,
      beat_id: beatId || null,
      tags: tags || [],
    })
    .select()
    .single();

  if (error) {
    console.error("[createPost] Database error:", error);
    throw new Error(`Database error: ${error.message}`);
  }

  console.log("[createPost] Post created successfully:", post.id);

  // Update rate limit tracking
  try {
    await supabase.from("user_post_rate_limits").upsert({
      user_id: userId,
      posts_last_hour: 1,
      last_post_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[createPost] Failed to update rate limit tracking:", err);
  }

  return post;
}

/**
 * Delete a post (owner or admin only)
 */
export async function deletePost(postId: string, userId: string, supabase: any) {
  // Get post to check ownership
  const { data: post } = await supabase
    .from("community_posts")
    .select("author_id")
    .eq("id", postId)
    .single();

  if (!post) {
    throw new Error("Post not found");
  }

  const isOwner = post.author_id === userId;
  const isAdmin = await isAdminUser(userId, supabase);

  if (!isOwner && !isAdmin) {
    throw new Error("You can only delete your own posts");
  }

  // Delete post (cascade deletes likes and comments)
  const { error } = await supabase
    .from("community_posts")
    .delete()
    .eq("id", postId);

  if (error) {
    console.error("[deletePost] Error:", error);
    throw new Error("Failed to delete post");
  }

  return { success: true };
}

/**
 * Like a post
 */
export async function likePost(postId: string, userId: string, supabase: any) {
  // Check if already liked
  const { data: existing } = await supabase
    .from("community_post_likes")
    .select("id")
    .eq("post_id", postId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) {
    throw new Error("You already liked this post");
  }

  // Add like
  const { error } = await supabase
    .from("community_post_likes")
    .insert({
      post_id: postId,
      user_id: userId,
    });

  if (error) {
    console.error("[likePost] Error:", error);
    throw new Error("Failed to like post");
  }

  // Update like count
  await supabase.rpc("increment_post_likes", { post_id: postId });

  // Create notification for post author (not for self-likes)
  const { data: post } = await supabase
    .from("community_posts")
    .select("author_id")
    .eq("id", postId)
    .single();

  if (post && post.author_id !== userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("name")
      .eq("id", userId)
      .single();

    await supabase.from("notifications").insert({
      user_id: post.author_id,
      type: "post_like",
      title: "New like on your post",
      message: `${profile?.name || "Someone"} liked your post`,
      link: `/community`,
      actor_id: userId,
    });
  }

  return { success: true };
}

/**
 * Unlike a post
 */
export async function unlikePost(postId: string, userId: string, supabase: any) {
  const { error } = await supabase
    .from("community_post_likes")
    .delete()
    .eq("post_id", postId)
    .eq("user_id", userId);

  if (error) {
    console.error("[unlikePost] Error:", error);
    throw new Error("Failed to unlike post");
  }

  // Update like count
  await supabase.rpc("decrement_post_likes", { post_id: postId });

  return { success: true };
}

/**
 * Create a comment
 */
export async function createComment(
  postId: string,
  userId: string,
  content: string,
  supabase: any,
  parentCommentId?: string
) {
  // Validate
  if (!content || content.trim().length === 0) {
    throw new Error("Comment cannot be empty");
  }

  if (content.length > 2000) {
    throw new Error("Comment is too long (max 2000 characters)");
  }

  const sanitized = sanitizePostContent(content);

  // Check rate limit (non-blocking)
  try {
    const { data: rateLimitOk, error: rateLimitError } = await supabase.rpc("check_comment_rate_limit", {
      _user_id: userId,
    });

    if (rateLimitError) {
      console.error("[createComment] Rate limit check error:", rateLimitError);
    } else if (rateLimitOk === false) {
      throw new Error("You're commenting too fast. Please wait a moment.");
    }
  } catch (err) {
    console.error("[createComment] Rate limit check failed:", err);
  }

  // Create comment
  const { data: comment, error } = await supabase
    .from("community_post_comments")
    .insert({
      post_id: postId,
      author_id: userId,
      content: sanitized,
      parent_comment_id: parentCommentId || null,
    })
    .select()
    .single();

  if (error) {
    console.error("[createComment] Error:", error);
    throw new Error("Failed to create comment");
  }

  // Update comment count
  await supabase.rpc("increment_post_comments", { post_id: postId });

  // Create notification
  const { data: post } = await supabase
    .from("community_posts")
    .select("author_id")
    .eq("id", postId)
    .single();

  if (post && post.author_id !== userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("name")
      .eq("id", userId)
      .single();

    const notifType = parentCommentId ? "comment_reply" : "post_comment";
    const notifMessage = parentCommentId
      ? `${profile?.name || "Someone"} replied to your comment`
      : `${profile?.name || "Someone"} commented on your post`;

    await supabase.from("notifications").insert({
      user_id: post.author_id,
      type: notifType,
      title: parentCommentId ? "New reply" : "New comment",
      message: notifMessage,
      link: `/community`,
      actor_id: userId,
    });
  }

  // Update rate limit tracking
  await supabase.from("user_post_rate_limits").upsert({
    user_id: userId,
    comments_last_hour: 1,
    last_comment_at: new Date().toISOString(),
  });

  return comment;
}

/**
 * Delete a comment
 */
export async function deleteComment(commentId: string, userId: string, supabase: any) {
  const { data: comment } = await supabase
    .from("community_post_comments")
    .select("author_id, post_id")
    .eq("id", commentId)
    .single();

  if (!comment) {
    throw new Error("Comment not found");
  }

  const isOwner = comment.author_id === userId;
  const isAdmin = await isAdminUser(userId, supabase);

  if (!isOwner && !isAdmin) {
    throw new Error("You can only delete your own comments");
  }

  const { error } = await supabase
    .from("community_post_comments")
    .delete()
    .eq("id", commentId);

  if (error) {
    console.error("[deleteComment] Error:", error);
    throw new Error("Failed to delete comment");
  }

  // Update comment count
  await supabase.rpc("decrement_post_comments", { post_id: comment.post_id });

  return { success: true };
}

/**
 * Pin/unpin a post (admin only)
 */
export async function pinPost(postId: string, userId: string, pinned: boolean, supabase: any) {
  const isAdmin = await isAdminUser(userId, supabase);

  if (!isAdmin) {
    throw new Error("Only admins can pin posts");
  }

  const { error } = await supabase
    .from("community_posts")
    .update({ is_pinned: pinned })
    .eq("id", postId);

  if (error) {
    console.error("[pinPost] Error:", error);
    throw new Error("Failed to update post");
  }

  return { success: true };
}

/**
 * Upload media files to storage
 */
export async function getMediaUploadUrl(userId: string, filename: string, supabase: any) {
  const timestamp = Date.now();
  const path = `${userId}/${timestamp}-${filename}`;

  // Generate signed URL for upload
  const { data, error } = await supabase.storage
    .from("community-media")
    .createSignedUploadUrl(path);

  if (error) {
    console.error("[getMediaUploadUrl] Error:", error);
    throw new Error("Failed to generate upload URL");
  }

  return {
    uploadUrl: data.signedUrl,
    path: data.path,
    publicUrl: supabase.storage.from("community-media").getPublicUrl(data.path).data.publicUrl,
  };
}
