import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { PostCard } from "@/components/community/PostCard";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, Loader2, Send } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/store";
import { formatDistanceToNow } from "date-fns";
import type { CommunityPost } from "@/lib/useCommunityFeed";

type Comment = {
  id: string;
  post_id: string;
  author_id: string;
  parent_comment_id: string | null;
  content: string;
  created_at: string;
  author?: {
    name: string;
    email: string;
  };
  producer_profile?: {
    username: string;
    avatar_url: string | null;
    logo_url: string | null;
    producer_name: string;
  };
};

export const Route = createFileRoute("/community/post/$postId")({
  component: PostDetailPage,
});

function PostDetailPage() {
  const { postId } = Route.useParams();
  const { user } = useAuth();
  const [post, setPost] = useState<CommunityPost | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);

  useEffect(() => {
    const loadPost = async () => {
      try {
        setLoading(true);
        
        // Fetch post
        const { data: postData, error: postError } = await supabase
          .from("community_posts")
          .select("*")
          .eq("id", postId)
          .single();

        if (postError) throw postError;

        // Fetch author profile
        const { data: profile } = await supabase
          .from("profiles")
          .select("id, name, email")
          .eq("id", postData.author_id)
          .single();

        // Fetch producer profile
        const { data: producerProfile } = await supabase
          .from("producer_profiles")
          .select("user_id, username, avatar_url, logo_url, producer_name")
          .eq("user_id", postData.author_id)
          .single();

        const fullPost: CommunityPost = {
          ...postData,
          author: profile || undefined,
          producer_profile: producerProfile || undefined,
        };

        setPost(fullPost);
      } catch (err: any) {
        console.error("[PostDetail] Error:", err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadPost();
  }, [postId]);

  // Load comments
  useEffect(() => {
    const loadComments = async () => {
      const { data: commentsData } = await supabase
        .from("community_post_comments")
        .select("*")
        .eq("post_id", postId)
        .is("parent_comment_id", null)
        .order("created_at", { ascending: true });

      if (commentsData) {
        // Load author info for each comment
        const authorIds = commentsData.map(c => c.author_id);
        
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, name, email")
          .in("id", authorIds);

        const { data: producerProfiles } = await supabase
          .from("producer_profiles")
          .select("user_id, username, avatar_url, logo_url, producer_name")
          .in("user_id", authorIds);

        const profileMap = new Map(profiles?.map(p => [p.id, p]) || []);
        const producerMap = new Map(producerProfiles?.map(p => [p.user_id, p]) || []);

        const enrichedComments = commentsData.map(comment => ({
          ...comment,
          author: profileMap.get(comment.author_id),
          producer_profile: producerMap.get(comment.author_id),
        }));

        setComments(enrichedComments);
      }
    };

    loadComments();
  }, [postId]);

  // Load current user avatar
  useEffect(() => {
    if (!user) return;
    
    const loadUserAvatar = async () => {
      const { data } = await supabase
        .from("producer_profiles")
        .select("avatar_url, logo_url")
        .eq("user_id", user.id)
        .maybeSingle();
      
      if (data) {
        setUserAvatar(data.avatar_url || data.logo_url || null);
      }
    };
    
    loadUserAvatar();
  }, [user]);

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user || !commentText.trim()) return;
    
    try {
      setSubmitting(true);
      
      const { data, error } = await supabase
        .from("community_post_comments")
        .insert({
          post_id: postId,
          author_id: user.id,
          content: commentText.trim(),
        })
        .select()
        .single();

      if (error) throw error;

      // Update comments count
      await supabase.rpc("increment_post_comments", { post_id: postId });

      // Add comment to list
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, name, email")
        .eq("id", user.id)
        .single();

      const { data: producerProfile } = await supabase
        .from("producer_profiles")
        .select("user_id, username, avatar_url, logo_url, producer_name")
        .eq("user_id", user.id)
        .single();

      setComments([...comments, {
        ...data,
        author: profile || undefined,
        producer_profile: producerProfile || undefined,
      }]);

      setCommentText("");
    } catch (err: any) {
      alert(err.message || "Failed to post comment");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Post not found</p>
        <Link to="/community">
          <Button variant="outline">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Community
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen max-w-2xl mx-auto">
      <div className="sticky top-0 z-10 backdrop-blur-xl bg-black/80 border-b border-white/10 p-4">
        <Link to="/community">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
        </Link>
      </div>

      <div className="border-b border-white/10">
        <PostCard post={post} />
      </div>

      {/* Comment Input */}
      {user && (
        <div className="border-b border-white/10 p-4">
          <form onSubmit={handleSubmitComment} className="flex gap-3">
            <Avatar className="h-10 w-10 flex-shrink-0">
              {userAvatar ? (
                <AvatarImage src={userAvatar} />
              ) : null}
              <AvatarFallback>{user.name[0]?.toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <Textarea
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Post your reply..."
                className="min-h-20 resize-none"
                maxLength={2000}
              />
              <div className="flex justify-between items-center mt-2">
                <span className="text-xs text-muted-foreground">
                  {commentText.length}/2000
                </span>
                <Button 
                  type="submit" 
                  disabled={submitting || !commentText.trim()}
                  className="rounded-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Posting...
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Reply
                    </>
                  )}
                </Button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Comments List */}
      <div className="divide-y divide-white/10">
        {comments.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <p>No comments yet. Be the first to comment!</p>
          </div>
        ) : (
          comments.map((comment) => {
            const authorName = comment.producer_profile?.producer_name || comment.author?.name || "User";
            const authorUsername = comment.producer_profile?.username || comment.author?.email?.split("@")[0] || "user";
            const authorAvatar = comment.producer_profile?.avatar_url || comment.producer_profile?.logo_url || null;

            return (
              <div key={comment.id} className="p-4 hover:bg-white/[0.02] transition">
                <div className="flex gap-3">
                  <Link to="/producer/$username" params={{ username: authorUsername }}>
                    <Avatar className="h-10 w-10">
                      {authorAvatar ? (
                        <AvatarImage src={authorAvatar} />
                      ) : null}
                      <AvatarFallback>{authorName[0]?.toUpperCase()}</AvatarFallback>
                    </Avatar>
                  </Link>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Link
                        to="/producer/$username"
                        params={{ username: authorUsername }}
                        className="font-bold hover:underline"
                      >
                        {authorName}
                      </Link>
                      <span className="text-muted-foreground text-sm">
                        @{authorUsername}
                      </span>
                      <span className="text-muted-foreground text-sm">·</span>
                      <span className="text-muted-foreground text-sm">
                        {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-[15px] leading-normal">
                      {comment.content}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
