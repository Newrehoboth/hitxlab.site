import { Link } from "@tanstack/react-router";
import { Heart, MessageCircle, MoreVertical, Pin, Trash2, ChevronLeft, ChevronRight, X, Send, Loader2 } from "lucide-react";
import { usePostLike } from "@/lib/usePostLike";
import { useAuth } from "@/lib/store";
import { useState, useEffect } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useServerFn } from "@tanstack/react-start";
import { deletePostFn, pinPostFn } from "@/lib/community.functions";
import { supabase } from "@/integrations/supabase/client";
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
  replies?: Comment[];
};

export function PostCard({ post, onDelete }: { post: CommunityPost; onDelete?: () => void }) {
  const { user } = useAuth();
  const { liked, count, toggle } = usePostLike(post.id);
  const [deleting, setDeleting] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [scrollContainer, setScrollContainer] = useState<HTMLDivElement | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);

  const deleteFn = useServerFn(deletePostFn);
  const pinFn = useServerFn(pinPostFn);

  const isAuthor = user?.id === post.author_id;
  const authorName = post.producer_profile?.producer_name || post.author?.name || "User";
  const authorUsername = post.producer_profile?.username || post.author?.email?.split("@")[0] || "user";
  // Try avatar_url first, then logo_url as fallback
  const authorAvatar = post.producer_profile?.avatar_url || post.producer_profile?.logo_url || null;
  
  // Debug logging for avatar
  console.log("[PostCard] Post author:", authorUsername, "Avatar URL:", authorAvatar?.substring(0, 50));
  
  // Function to linkify URLs in text
  const linkifyText = (text: string) => {
    // URL regex pattern
    const urlPattern = /(https?:\/\/[^\s]+)|(www\.[^\s]+)|([a-zA-Z0-9][a-zA-Z0-9-]{1,61}[a-zA-Z0-9]\.[^\s]+)/g;
    
    const parts = [];
    let lastIndex = 0;
    let match;
    
    while ((match = urlPattern.exec(text)) !== null) {
      // Add text before the URL
      if (match.index > lastIndex) {
        parts.push(
          <span key={`text-${lastIndex}`}>{text.substring(lastIndex, match.index)}</span>
        );
      }
      
      // Add the URL as a link
      let url = match[0];
      let href = url;
      
      // Add https:// if not present
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        href = 'https://' + url;
      }
      
      parts.push(
        <a
          key={`link-${match.index}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-red-500 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {url}
        </a>
      );
      
      lastIndex = match.index + match[0].length;
    }
    
    // Add remaining text
    if (lastIndex < text.length) {
      parts.push(
        <span key={`text-${lastIndex}`}>{text.substring(lastIndex)}</span>
      );
    }
    
    return parts.length > 0 ? parts : text;
  };
  
  // Load user avatar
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
  
  const handleSubmitComment = async (e: React.FormEvent, parentId?: string) => {
    e.preventDefault();
    
    if (!user || !commentText.trim()) return;
    
    try {
      setSubmitting(true);
      
      const { error } = await supabase
        .from("community_post_comments")
        .insert({
          post_id: post.id,
          author_id: user.id,
          content: commentText.trim(),
        });

      if (error) throw error;

      // Close the comment box and clear text
      setCommentText("");
      setCommentsOpen(false);
      
      // Refresh the page or show success message
      alert("Comment posted successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to post comment");
    } finally {
      setSubmitting(false);
    }
  };
  
  const toggleComments = () => {
    setCommentsOpen(!commentsOpen);
  };
  
  const scrollToNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scrollContainer) {
      const scrollAmount = scrollContainer.offsetWidth - 60;
      scrollContainer.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  };
  
  const scrollToPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (scrollContainer) {
      const scrollAmount = scrollContainer.offsetWidth - 60;
      scrollContainer.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    }
  };
  
  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };
  
  const nextLightboxImage = () => {
    if (post.media_urls && lightboxIndex < post.media_urls.length - 1) {
      setLightboxIndex(lightboxIndex + 1);
    }
  };
  
  const prevLightboxImage = () => {
    if (lightboxIndex > 0) {
      setLightboxIndex(lightboxIndex - 1);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this post?")) return;

    try {
      setDeleting(true);
      await deleteFn({ data: { postId: post.id } });
      onDelete?.();
    } catch (error: any) {
      alert(error.message || "Failed to delete post");
    } finally {
      setDeleting(false);
    }
  };

  const handlePin = async () => {
    try {
      await pinFn({ data: { postId: post.id, pinned: !post.is_pinned } });
      window.location.reload();
    } catch (error: any) {
      alert(error.message || "Failed to pin post");
    }
  };

  return (
    <div className="p-4 hover:bg-white/[0.02] transition cursor-pointer">
      <div className="flex gap-3" onClick={() => window.location.href = `/community/post/${post.id}`}>
        {/* Avatar */}
        <Link to="/producer/$username" params={{ username: authorUsername }} onClick={(e) => e.stopPropagation()}>
          <Avatar className="h-10 w-10">
            {authorAvatar ? (
              <AvatarImage 
                src={authorAvatar} 
                alt={authorName}
                onError={(e) => {
                  console.error("[PostCard] Avatar failed to load for:", authorUsername);
                }}
              />
            ) : null}
            <AvatarFallback>{authorName[0]?.toUpperCase()}</AvatarFallback>
          </Avatar>
        </Link>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap">
              <Link
                to="/producer/$username"
                params={{ username: authorUsername }}
                className="font-bold hover:underline"
              >
                {authorName}
              </Link>
              <span className="text-muted-foreground">
                @{authorUsername}
              </span>
              <span className="text-muted-foreground">·</span>
              <span className="text-muted-foreground text-sm">
                {formatDistanceToNow(new Date(post.created_at), { addSuffix: true })}
              </span>
            </div>

            {/* Actions Menu */}
            {(isAuthor || user?.role === "admin") && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 -mt-1">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {user?.role === "admin" && (
                    <DropdownMenuItem onClick={handlePin}>
                      <Pin className="mr-2 h-4 w-4" />
                      {post.is_pinned ? "Unpin" : "Pin"} Post
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem onClick={handleDelete} disabled={deleting} className="text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {/* Pinned Badge */}
          {post.is_pinned && (
            <div className="flex items-center gap-1 text-muted-foreground text-sm mb-2">
              <Pin className="h-3 w-3" />
              <span>Pinned</span>
            </div>
          )}

          {/* Tags - Make them clickable */}
          {post.tags && post.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-2">
              {post.tags.map((tag) => (
                <Link
                  key={tag}
                  to="/community"
                  search={{ tag }}
                  className="hover:underline"
                >
                  <Badge variant="secondary" className="text-xs font-normal cursor-pointer hover:bg-white/20">
                    #{tag}
                  </Badge>
                </Link>
              ))}
            </div>
          )}

          {/* Post Content */}
          <div className="mb-3">
            <p className="whitespace-pre-wrap text-[15px] leading-normal">
              {linkifyText(post.content)}
            </p>
          </div>

          {/* Media Carousel - Horizontal Scroll */}
          {post.media_urls && post.media_urls.length > 0 && (
            <div className="mb-3 relative group">
              {/* Scrollable container */}
              <div 
                ref={setScrollContainer}
                className="flex gap-2 overflow-x-auto snap-x snap-mandatory scroll-smooth"
                style={{ 
                  scrollbarWidth: 'none',
                  msOverflowStyle: 'none',
                  WebkitOverflowScrolling: 'touch'
                }}
              >
                <style>{`
                  .flex.overflow-x-auto::-webkit-scrollbar {
                    display: none;
                  }
                `}</style>
                {post.media_urls.map((url, i) => (
                  <div 
                    key={i} 
                    className="relative flex-shrink-0 snap-start cursor-pointer rounded-2xl overflow-hidden border border-white/10"
                    style={{ width: 'calc(100% - 60px)', maxHeight: '500px' }}
                    onClick={() => openLightbox(i)}
                  >
                    <img src={url} alt="" className="w-full h-auto object-contain rounded-2xl" />
                  </div>
                ))}
              </div>
              
              {/* Navigation Arrows - Show if multiple images */}
              {post.media_urls.length > 1 && (
                <>
                  {/* Left Arrow */}
                  <button
                    onClick={scrollToPrev}
                    className="absolute left-3 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-white rounded-full p-2.5 opacity-0 group-hover:opacity-100 transition z-10"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  
                  {/* Right Arrow */}
                  <button
                    onClick={scrollToNext}
                    className="absolute right-3 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-white rounded-full p-2.5 opacity-0 group-hover:opacity-100 transition z-10"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          )}
          
          {/* Lightbox Modal */}
          {lightboxOpen && (
            <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
              <DialogContent className="max-w-5xl w-[90vw] h-[85vh] p-4 bg-black/95 border-white/10">
                <div className="relative w-full h-full flex items-center justify-center">
                  {/* Close Button */}
                  <button
                    onClick={() => setLightboxOpen(false)}
                    className="absolute top-2 right-2 z-50 bg-black/70 hover:bg-black/90 text-white rounded-full p-2"
                  >
                    <X className="h-6 w-6" />
                  </button>
                  
                  {/* Image Counter */}
                  {post.media_urls && post.media_urls.length > 1 && (
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 z-50 bg-black/70 text-white text-sm font-semibold px-3 py-1.5 rounded-full">
                      {lightboxIndex + 1} / {post.media_urls.length}
                    </div>
                  )}
                  
                  {/* Main Image */}
                  {post.media_urls && (
                    <img 
                      src={post.media_urls[lightboxIndex]} 
                      alt="" 
                      className="max-w-full max-h-full object-contain"
                    />
                  )}
                  
                  {/* Navigation Arrows */}
                  {post.media_urls && post.media_urls.length > 1 && (
                    <>
                      {lightboxIndex > 0 && (
                        <button
                          onClick={prevLightboxImage}
                          className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-white rounded-full p-3"
                        >
                          <ChevronLeft className="h-8 w-8" />
                        </button>
                      )}
                      
                      {lightboxIndex < post.media_urls.length - 1 && (
                        <button
                          onClick={nextLightboxImage}
                          className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/70 hover:bg-black/90 text-white rounded-full p-3"
                        >
                          <ChevronRight className="h-8 w-8" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </DialogContent>
            </Dialog>
          )}

          {/* Actions Bar */}
          <div className="flex items-center justify-between max-w-md -ml-2" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={toggleComments}
              className="flex items-center gap-2 group p-2 rounded-full hover:bg-red-500/10 transition"
            >
              <div className="p-2 rounded-full group-hover:bg-red-500/20 transition">
                <MessageCircle className="h-[18px] w-[18px] text-muted-foreground group-hover:text-red-500" />
              </div>
              {post.comments_count > 0 && (
                <span className="text-sm text-muted-foreground group-hover:text-red-500">
                  {post.comments_count}
                </span>
              )}
            </button>

            <button 
              onClick={toggle}
              className={`flex items-center gap-2 group p-2 rounded-full hover:bg-red-500/10 transition ${
                liked ? "text-red-500" : ""
              }`}
            >
              <div className="p-2 rounded-full group-hover:bg-red-500/20 transition">
                <Heart className={`h-[18px] w-[18px] ${
                  liked ? "fill-current text-red-500" : "text-muted-foreground group-hover:text-red-500"
                }`} />
              </div>
              {count > 0 && (
                <span className={`text-sm ${liked ? "text-red-500" : "text-muted-foreground group-hover:text-red-500"}`}>
                  {count}
                </span>
              )}
            </button>

            <button className="flex items-center gap-2 group p-2 rounded-full hover:bg-green-500/10 transition">
              <div className="p-2 rounded-full group-hover:bg-green-500/20 transition">
                <svg className="h-[18px] w-[18px] text-muted-foreground group-hover:text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </div>
            </button>

            <button className="flex items-center gap-2 group p-2 rounded-full hover:bg-blue-500/10 transition">
              <div className="p-2 rounded-full group-hover:bg-blue-500/20 transition">
                <svg className="h-[18px] w-[18px] text-muted-foreground group-hover:text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
              </div>
            </button>
          </div>
        </div>
      </div>
      
      {/* Expandable Comments Section - ONLY INPUT BOX */}
      {commentsOpen && user && (
        <div className="border-t border-white/10 bg-white/[0.02]">
          {/* Comment Input Only */}
          <div className="p-4">
            <form onSubmit={(e) => handleSubmitComment(e)} className="flex gap-3">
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
                  className="min-h-20 resize-none bg-transparent border-red-500/20 focus:border-red-500"
                  maxLength={2000}
                  autoFocus
                />
                <div className="flex justify-between items-center mt-2">
                  <span className="text-xs text-muted-foreground">
                    {commentText.length}/2000
                  </span>
                  <Button 
                    type="submit" 
                    disabled={submitting || !commentText.trim()}
                    size="sm"
                    className="rounded-full bg-red-600 hover:bg-red-700"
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
        </div>
      )}
    </div>
  );
}
