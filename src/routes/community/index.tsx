import { createFileRoute, Link } from "@tanstack/react-router";
import { useCommunityFeed } from "@/lib/useCommunityFeed";
import { PostCard } from "@/components/community/PostCard";
import { CreatePostForm } from "@/components/community/CreatePostForm";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Users, Plus, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { useAuth } from "@/lib/store";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { Navbar } from "@/components/Navbar";
import { Player } from "@/components/Player";
import { CartDrawer } from "@/components/CartDrawer";

export const Route = createFileRoute("/community/")({
  component: CommunityPage,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      tag: (search.tag as string) || undefined,
    };
  },
});

function CommunityPage() {
  const { tag } = Route.useSearch();
  const { user } = useAuth();
  const { posts, loading, hasMore, loadMore, refresh, error } = useCommunityFeed(
    tag ? { tags: [tag] } : undefined
  );
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [currentUserAvatar, setCurrentUserAvatar] = useState<string | null>(null);
  const [suggestedProducers, setSuggestedProducers] = useState<any[]>([]);
  const [trendingTags, setTrendingTags] = useState<Array<{ tag: string; count: number }>>([]);

  // Load current user's avatar from producer_profile
  useEffect(() => {
    if (!user) return;
    
    const loadUserAvatar = async () => {
      const { data } = await supabase
        .from("producer_profiles")
        .select("avatar_url, logo_url")
        .eq("user_id", user.id)
        .maybeSingle();
      
      if (data) {
        // Try avatar_url first, then logo_url as fallback
        setCurrentUserAvatar(data.avatar_url || data.logo_url || null);
        console.log("[Community] Current user avatar loaded:", data.avatar_url || data.logo_url);
      }
    };
    
    loadUserAvatar();
  }, [user]);
  
  // Load suggested producers for "Who to follow"
  useEffect(() => {
    const loadSuggestedProducers = async () => {
      const { data } = await supabase
        .from("producer_profiles")
        .select("user_id, username, producer_name, avatar_url, logo_url")
        .limit(3);
      
      if (data) {
        setSuggestedProducers(data);
      }
    };
    
    loadSuggestedProducers();
  }, []);
  
  // Load trending tags
  useEffect(() => {
    const loadTrendingTags = async () => {
      const { data } = await supabase
        .rpc('get_trending_tags', { limit_count: 3 });
      
      if (data) {
        setTrendingTags(data);
      }
    };
    
    loadTrendingTags();
  }, []);

  const handlePostCreated = () => {
    setCreateDialogOpen(false);
    refresh();
  };

  return (
    <>
      <Navbar />
      <div className="min-h-screen">
        {/* Mobile-first responsive layout */}
        <div className="w-full lg:max-w-[1280px] lg:mx-auto lg:flex">
        {/* Left Sidebar - Hidden on mobile, visible on large screens */}
        <div className="hidden lg:flex w-[275px] flex-col fixed left-0 h-screen px-6 py-4" style={{ left: 'max(0px, calc(50% - 640px))' }}>
          <div className="flex flex-col gap-2">
            <Link
              to="/"
              className="flex items-center gap-4 px-4 py-3 rounded-full hover:bg-white/5 transition text-lg font-medium"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
              </svg>
              Home
            </Link>
            
            <Link
              to="/browse"
              className="flex items-center gap-4 px-4 py-3 rounded-full hover:bg-white/5 transition text-lg font-medium"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
              </svg>
              Explore
            </Link>

            <Link
              to="/community"
              className="flex items-center gap-4 px-4 py-3 rounded-full bg-white/10 transition text-lg font-bold"
            >
              <Users className="h-6 w-6" />
              Community
            </Link>

            <Link
              to="/notifications"
              className="flex items-center gap-4 px-4 py-3 rounded-full hover:bg-white/5 transition text-lg font-medium"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
              </svg>
              Notifications
            </Link>

            <Link
              to="/settings"
              className="flex items-center gap-4 px-4 py-3 rounded-full hover:bg-white/5 transition text-lg font-medium"
            >
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
              Profile
            </Link>
          </div>

          {user && (
            <Button 
              onClick={() => setCreateDialogOpen(true)}
              className="w-full mt-4 rounded-full bg-red-600 hover:bg-red-700 font-bold text-base h-12"
            >
              Post
            </Button>
          )}
        </div>

        {/* Main Feed - Full width on mobile, constrained on desktop */}
        <div className="w-full lg:flex-1 lg:ml-[275px] lg:max-w-[600px] lg:border-x border-white/10" style={{ marginLeft: 'clamp(0px, calc(50% - 365px), 275px)' }}>
          {/* Header */}
          <div className="sticky top-0 z-10 backdrop-blur-xl bg-black/80 border-b border-white/10">
            <div className="px-4 py-3">
              <h1 className="text-xl font-bold">Community</h1>
              {tag && (
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span className="text-sm text-muted-foreground">Filtered by:</span>
                  <Badge variant="secondary" className="text-xs">
                    #{tag}
                  </Badge>
                  <Link to="/community" className="text-xs text-blue-500 hover:underline">
                    Clear filter
                  </Link>
                </div>
              )}
            </div>
            
            {/* Single Tab */}
            <div className="border-b border-white/10">
              <div className="px-4 py-3 text-sm font-semibold border-b-4 border-red-500 inline-block">
                For you
              </div>
            </div>
          </div>

          {/* Create Post (Mobile/Inline) */}
          {user && (
            <div className="border-b border-white/10 p-4">
              <div className="flex gap-2 sm:gap-3">
                <Link to="/producer/$username" params={{ username: user.email?.split("@")[0] || "user" }}>
                  <Avatar className="h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0">
                    {currentUserAvatar ? (
                      <AvatarImage src={currentUserAvatar} alt={user.name} />
                    ) : null}
                    <AvatarFallback className="text-sm">{user.name[0]?.toUpperCase()}</AvatarFallback>
                  </Avatar>
                </Link>
                <button
                  onClick={() => setCreateDialogOpen(true)}
                  className="flex-1 text-left text-muted-foreground text-base sm:text-lg py-2"
                >
                  What's on your mind?
                </button>
              </div>
            </div>
          )}

          {/* Error State */}
          {error && (
            <div className="border-b border-white/10 p-4">
              <div className="rounded-lg bg-destructive/10 p-4 text-destructive">
                <p className="font-semibold">Error loading community feed</p>
                <p className="text-sm mt-1">{error}</p>
                <Button onClick={refresh} variant="outline" size="sm" className="mt-3">
                  Try Again
                </Button>
              </div>
            </div>
          )}

          {/* Loading State */}
          {loading && posts.length === 0 && (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          )}

          {/* Posts Feed */}
          <div>
            {posts.map((post) => (
              <div key={post.id} className="border-b border-white/10">
                <PostCard post={post} onDelete={refresh} />
              </div>
            ))}
          </div>

          {/* Empty State */}
          {!loading && posts.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
              <Users className="h-16 w-16 text-muted-foreground mb-4" />
              <h3 className="text-xl font-bold mb-2">Welcome to Community</h3>
              <p className="text-muted-foreground mb-6 max-w-sm">
                This is where you'll see posts from producers, beatmakers, and creators. Start by posting something!
              </p>
              {user && (
                <Button onClick={() => setCreateDialogOpen(true)} className="rounded-full">
                  <Plus className="mr-2 h-4 w-4" />
                  Create your first post
                </Button>
              )}
            </div>
          )}

          {/* Load More */}
          {hasMore && posts.length > 0 && (
            <div className="border-b border-white/10 p-4 text-center">
              <Button
                onClick={loadMore}
                disabled={loading}
                variant="ghost"
                className="w-full"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Loading more posts...
                  </>
                ) : (
                  "Show more posts"
                )}
              </Button>
            </div>
          )}
        </div>

        {/* Right Sidebar - Trending/Suggestions - Hidden on mobile and tablets */}
        <div className="hidden xl:block w-[350px] px-6 py-4 fixed right-0" style={{ right: 'max(0px, calc(50% - 640px))' }}>
          <div className="sticky top-4 space-y-4">
            {/* Search */}
            <div className="relative">
              <svg
                className="absolute left-3 top-3 h-5 w-5 text-muted-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Search"
                className="w-full bg-white/5 border border-white/10 rounded-full pl-10 pr-4 py-3 focus:outline-none focus:border-red-500"
              />
            </div>

            {/* What's happening */}
            <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <div className="p-4 border-b border-white/10">
                <h2 className="text-xl font-bold">What's happening</h2>
              </div>
              
              <div className="divide-y divide-white/10">
                {trendingTags.length > 0 ? (
                  trendingTags.map((item) => (
                    <Link
                      key={item.tag}
                      to="/community"
                      search={{ tag: item.tag }}
                      className="block p-4 hover:bg-white/5 cursor-pointer transition"
                    >
                      <p className="text-xs text-muted-foreground">Trending</p>
                      <p className="font-bold">#{item.tag}</p>
                      <p className="text-xs text-muted-foreground">{item.count} posts</p>
                    </Link>
                  ))
                ) : (
                  <>
                    <div className="p-4 hover:bg-white/5 cursor-pointer transition">
                      <p className="text-xs text-muted-foreground">Trending in Music</p>
                      <p className="font-bold">#BeatMaking</p>
                      <p className="text-xs text-muted-foreground">Start the trend</p>
                    </div>
                    
                    <div className="p-4 hover:bg-white/5 cursor-pointer transition">
                      <p className="text-xs text-muted-foreground">Trending</p>
                      <p className="font-bold">#ProducerLife</p>
                      <p className="text-xs text-muted-foreground">Start the trend</p>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Who to follow */}
            <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
              <div className="p-4 border-b border-white/10">
                <h2 className="text-xl font-bold">Who to follow</h2>
              </div>
              
              <div className="divide-y divide-white/10">
                {suggestedProducers.length > 0 ? (
                  suggestedProducers.map((producer) => (
                    <div key={producer.user_id} className="p-4 flex items-center justify-between hover:bg-white/5 transition">
                      <Link
                        to="/producer/$username"
                        params={{ username: producer.username }}
                        className="flex items-center gap-3 flex-1"
                      >
                        <Avatar className="h-10 w-10">
                          {producer.avatar_url || producer.logo_url ? (
                            <AvatarImage src={producer.avatar_url || producer.logo_url} />
                          ) : null}
                          <AvatarFallback>{producer.producer_name?.[0]?.toUpperCase() || 'P'}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-bold text-sm">{producer.producer_name}</p>
                          <p className="text-xs text-muted-foreground">@{producer.username}</p>
                        </div>
                      </Link>
                      <Button size="sm" variant="outline" className="rounded-full">
                        Follow
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="p-4 flex items-center justify-between hover:bg-white/5 transition">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarFallback>P</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-bold text-sm">Top Producer</p>
                        <p className="text-xs text-muted-foreground">@producer</p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="rounded-full">
                      Follow
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Action Button for Mobile */}
      {user && (
        <button
          onClick={() => setCreateDialogOpen(true)}
          className="lg:hidden fixed bottom-6 right-6 z-50 bg-red-600 hover:bg-red-700 text-white rounded-full p-4 shadow-lg"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* Create Post Dialog - Mobile optimized */}
      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create a Post</DialogTitle>
          </DialogHeader>
          <CreatePostForm onSuccess={handlePostCreated} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
