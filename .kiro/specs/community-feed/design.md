# Community Feed Feature - Design Document

## 1. High-Level Design

### 1.1 System Architecture

The Community Feed is a social engagement feature integrated into the Hitxlab platform that enables producers and beatmakers to share content, interact through likes and comments, and build community connections.

**Architecture Overview:**

```
┌─────────────────────────────────────────────────────────────┐
│                     Client Layer (React)                     │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  TanStack Router (File-based routing)                  │ │
│  │  - /community (main feed)                              │ │
│  │  - /community/post/$id (individual post)               │ │
│  │  - /producer/$username (profile with community posts)  │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  UI Components (Radix UI + Tailwind CSS)              │ │
│  │  - CommunityFeed, PostCard, CreatePostForm             │ │
│  │  - CommentSection, CategoryFilter                      │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  State Management (TanStack Query)                     │ │
│  │  - Query caching (5 min), optimistic updates          │ │
│  │  - Infinite scroll pagination                          │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                   Backend Layer (Supabase)                   │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  PostgreSQL Database                                   │ │
│  │  - community_posts, community_comments                 │ │
│  │  - community_post_likes, community_reports             │ │
│  │  - Row Level Security (RLS) policies                   │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Supabase Storage (Images)                             │ │
│  │  - community-post-images bucket                        │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Notifications System (existing)                       │ │
│  │  - Integration with notifications table                │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### 1.2 Data Flow

**Post Creation Flow:**
1. User fills CreatePostForm (text, category, images, link)
2. Images uploaded to Supabase Storage (community-post-images bucket)
3. Post data inserted into community_posts table
4. TanStack Query invalidates feed cache
5. New post appears in feed with optimistic UI update

**Like/Unlike Flow:**
1. User clicks like button
2. Optimistic UI update (instant visual feedback)
3. Insert/delete operation in community_post_likes table
4. If liked by another user, notification created for post author
5. Query refetch updates actual like count

**Comment Flow:**
1. User submits comment/reply
2. Insert into community_comments table
3. Notification created for post/comment author
4. Comment section updates with new comment

**Feed Loading Flow:**
1. Initial load: Fetch first 20 posts with author profiles
2. Query includes like counts, comment counts, user's like status
3. Infinite scroll triggers next page load
4. Category/search filters modify query parameters

### 1.3 Component Architecture Diagram

```
CommunityPage
├── PageHeader (title, description)
├── CreatePostButton (triggers dialog)
├── FeedControls
│   ├── SearchInput (debounced)
│   ├── SortSelect (Latest/Popular)
│   └── CategoryFilter (tabs)
├── CommunityFeed
│   ├── PostCard[] (list of posts)
│   │   ├── PostHeader (author, timestamp, category)
│   │   ├── PostContent (text, images, link preview)
│   │   ├── PostActions (like, comment, share)
│   │   └── CommentSection (expandable)
│   │       ├── CommentList
│   │       │   └── CommentItem[]
│   │       │       ├── CommentHeader
│   │       │       ├── CommentText
│   │       │       ├── ReplyButton
│   │       │       └── ReplyList (nested once)
│   │       └── CommentInput
│   └── InfiniteScrollTrigger
└── CreatePostDialog
    └── CreatePostForm
        ├── TextArea
        ├── CategorySelect
        ├── ImageUpload (max 5)
        └── LinkInput

ProducerProfilePage
└── CommunityPostsSection (filtered by user_id)
```

## 2. Low-Level Design

### 2.1 Database Schema

#### 2.1.1 community_posts Table

```sql
CREATE TABLE community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 5000),
  category TEXT NOT NULL CHECK (category IN (
    'General Discussion',
    'Announcements',
    'Questions',
    'Beat Showcase',
    'Tips & Knowledge'
  )),
  image_urls TEXT[] DEFAULT '{}',
  link_url TEXT,
  link_metadata JSONB, -- {title, description, image, domain}
  is_edited BOOLEAN DEFAULT FALSE,
  is_deleted BOOLEAN DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_community_posts_user_id ON community_posts(user_id);
CREATE INDEX idx_community_posts_category ON community_posts(category);
CREATE INDEX idx_community_posts_created_at ON community_posts(created_at DESC);
CREATE INDEX idx_community_posts_deleted ON community_posts(is_deleted) WHERE is_deleted = FALSE;

-- Full-text search index
CREATE INDEX idx_community_posts_content_search ON community_posts 
  USING gin(to_tsvector('english', content));

-- Trigger to update updated_at
CREATE TRIGGER update_community_posts_updated_at
  BEFORE UPDATE ON community_posts
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
```

#### 2.1.2 community_comments Table

```sql
CREATE TABLE community_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_comment_id UUID REFERENCES community_comments(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 2000),
  is_deleted BOOLEAN DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_community_comments_post_id ON community_comments(post_id);
CREATE INDEX idx_community_comments_user_id ON community_comments(user_id);
CREATE INDEX idx_community_comments_parent ON community_comments(parent_comment_id);
CREATE INDEX idx_community_comments_created_at ON community_comments(created_at ASC);

-- Constraint: replies cannot have replies (max 1 level nesting)
CREATE OR REPLACE FUNCTION check_comment_nesting_level()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.parent_comment_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM community_comments 
      WHERE id = NEW.parent_comment_id 
      AND parent_comment_id IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Replies cannot have replies (max 1 level nesting)';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER enforce_comment_nesting
  BEFORE INSERT OR UPDATE ON community_comments
  FOR EACH ROW
  EXECUTE FUNCTION check_comment_nesting_level();
```

#### 2.1.3 community_post_likes Table

```sql
CREATE TABLE community_post_likes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(post_id, user_id) -- Prevent duplicate likes
);

-- Indexes
CREATE INDEX idx_community_post_likes_post_id ON community_post_likes(post_id);
CREATE INDEX idx_community_post_likes_user_id ON community_post_likes(user_id);
```

#### 2.1.4 community_reports Table

```sql
CREATE TABLE community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id UUID REFERENCES community_posts(id) ON DELETE CASCADE,
  comment_id UUID REFERENCES community_comments(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'resolved', 'dismissed')),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CHECK (
    (post_id IS NOT NULL AND comment_id IS NULL) OR
    (post_id IS NULL AND comment_id IS NOT NULL)
  )
);

-- Indexes
CREATE INDEX idx_community_reports_status ON community_reports(status);
CREATE INDEX idx_community_reports_post_id ON community_reports(post_id);
CREATE INDEX idx_community_reports_comment_id ON community_reports(comment_id);
```

### 2.2 Row Level Security (RLS) Policies

#### 2.2.1 community_posts RLS

```sql
-- Enable RLS
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can view non-deleted posts
CREATE POLICY "Public posts are viewable by everyone"
  ON community_posts FOR SELECT
  USING (is_deleted = FALSE);

-- Policy: Authenticated users can create posts
CREATE POLICY "Authenticated users can create posts"
  ON community_posts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own posts
CREATE POLICY "Users can update own posts"
  ON community_posts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can soft-delete their own posts
CREATE POLICY "Users can delete own posts"
  ON community_posts FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND is_deleted = TRUE);

-- Policy: Admins can view all posts (including deleted)
CREATE POLICY "Admins can view all posts"
  ON community_posts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );

-- Policy: Admins can delete any post
CREATE POLICY "Admins can delete any post"
  ON community_posts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );
```

#### 2.2.2 community_comments RLS

```sql
ALTER TABLE community_comments ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can view non-deleted comments
CREATE POLICY "Public comments are viewable"
  ON community_comments FOR SELECT
  USING (is_deleted = FALSE);

-- Policy: Authenticated users can create comments
CREATE POLICY "Authenticated users can comment"
  ON community_comments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own comments
CREATE POLICY "Users can delete own comments"
  ON community_comments FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id AND is_deleted = TRUE);

-- Policy: Admins can delete any comment
CREATE POLICY "Admins can delete any comment"
  ON community_comments FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM user_roles
      WHERE user_roles.user_id = auth.uid()
      AND user_roles.role = 'admin'
    )
  );
```

#### 2.2.3 community_post_likes RLS

```sql
ALTER TABLE community_post_likes ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can view likes
CREATE POLICY "Likes are viewable by everyone"
  ON community_post_likes FOR SELECT
  USING (TRUE);

-- Policy: Authenticated users can like posts
CREATE POLICY "Authenticated users can like posts"
  ON community_post_likes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can unlike their own likes
CREATE POLICY "Users can unlike posts"
  ON community_post_likes FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);
```

### 2.3 Database Functions

#### 2.3.1 Get Feed Posts with Aggregated Data

```sql
CREATE OR REPLACE FUNCTION get_community_feed(
  p_user_id UUID,
  p_category TEXT DEFAULT NULL,
  p_search TEXT DEFAULT NULL,
  p_sort TEXT DEFAULT 'latest',
  p_limit INT DEFAULT 20,
  p_offset INT DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  content TEXT,
  category TEXT,
  image_urls TEXT[],
  link_url TEXT,
  link_metadata JSONB,
  is_edited BOOLEAN,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  author_name TEXT,
  author_username TEXT,
  author_avatar_url TEXT,
  like_count BIGINT,
  comment_count BIGINT,
  user_has_liked BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    p.id,
    p.user_id,
    p.content,
    p.category,
    p.image_urls,
    p.link_url,
    p.link_metadata,
    p.is_edited,
    p.created_at,
    p.updated_at,
    pr.name AS author_name,
    pp.username AS author_username,
    pp.avatar_url AS author_avatar_url,
    COALESCE(like_counts.count, 0) AS like_count,
    COALESCE(comment_counts.count, 0) AS comment_count,
    EXISTS (
      SELECT 1 FROM community_post_likes 
      WHERE post_id = p.id AND user_id = p_user_id
    ) AS user_has_liked
  FROM community_posts p
  LEFT JOIN profiles pr ON p.user_id = pr.id
  LEFT JOIN producer_profiles pp ON p.user_id = pp.user_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*) as count 
    FROM community_post_likes 
    WHERE post_id = p.id
  ) like_counts ON TRUE
  LEFT JOIN LATERAL (
    SELECT COUNT(*) as count 
    FROM community_comments 
    WHERE post_id = p.id AND is_deleted = FALSE
  ) comment_counts ON TRUE
  WHERE p.is_deleted = FALSE
    AND (p_category IS NULL OR p.category = p_category)
    AND (
      p_search IS NULL OR 
      p.content ILIKE '%' || p_search || '%' OR
      pr.name ILIKE '%' || p_search || '%'
    )
  ORDER BY 
    CASE 
      WHEN p_sort = 'popular' THEN like_counts.count
      ELSE NULL
    END DESC NULLS LAST,
    p.created_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

#### 2.3.2 Get Comments with Replies

```sql
CREATE OR REPLACE FUNCTION get_post_comments(
  p_post_id UUID,
  p_user_id UUID
)
RETURNS TABLE (
  id UUID,
  post_id UUID,
  user_id UUID,
  parent_comment_id UUID,
  content TEXT,
  created_at TIMESTAMPTZ,
  author_name TEXT,
  author_username TEXT,
  author_avatar_url TEXT,
  reply_count BIGINT,
  is_author BOOLEAN
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.post_id,
    c.user_id,
    c.parent_comment_id,
    c.content,
    c.created_at,
    pr.name AS author_name,
    pp.username AS author_username,
    pp.avatar_url AS author_avatar_url,
    COALESCE(reply_counts.count, 0) AS reply_count,
    (c.user_id = p_user_id) AS is_author
  FROM community_comments c
  LEFT JOIN profiles pr ON c.user_id = pr.id
  LEFT JOIN producer_profiles pp ON c.user_id = pp.user_id
  LEFT JOIN LATERAL (
    SELECT COUNT(*) as count 
    FROM community_comments replies
    WHERE replies.parent_comment_id = c.id 
    AND replies.is_deleted = FALSE
  ) reply_counts ON TRUE
  WHERE c.post_id = p_post_id 
    AND c.is_deleted = FALSE
  ORDER BY 
    c.parent_comment_id NULLS FIRST,
    c.created_at ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

#### 2.3.3 Create Notification on Like

```sql
CREATE OR REPLACE FUNCTION notify_on_post_like()
RETURNS TRIGGER AS $$
BEGIN
  -- Don't notify if user likes their own post
  IF NEW.user_id != (SELECT user_id FROM community_posts WHERE id = NEW.post_id) THEN
    INSERT INTO notifications (
      user_id,
      actor_id,
      type,
      title,
      message,
      link
    )
    SELECT 
      p.user_id,
      NEW.user_id,
      'like',
      'New like on your post',
      pr.name || ' liked your post',
      '/community/post/' || NEW.post_id
    FROM community_posts p
    LEFT JOIN profiles pr ON pr.id = NEW.user_id
    WHERE p.id = NEW.post_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_post_like
  AFTER INSERT ON community_post_likes
  FOR EACH ROW
  EXECUTE FUNCTION notify_on_post_like();
```

#### 2.3.4 Create Notification on Comment

```sql
CREATE OR REPLACE FUNCTION notify_on_comment()
RETURNS TRIGGER AS $$
BEGIN
  -- Notify post author (if not commenting on own post)
  IF NEW.parent_comment_id IS NULL THEN
    IF NEW.user_id != (SELECT user_id FROM community_posts WHERE id = NEW.post_id) THEN
      INSERT INTO notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        link
      )
      SELECT 
        p.user_id,
        NEW.user_id,
        'comment',
        'New comment on your post',
        pr.name || ' commented on your post',
        '/community/post/' || NEW.post_id
      FROM community_posts p
      LEFT JOIN profiles pr ON pr.id = NEW.user_id
      WHERE p.id = NEW.post_id;
    END IF;
  -- Notify parent comment author (if not replying to own comment)
  ELSE
    IF NEW.user_id != (SELECT user_id FROM community_comments WHERE id = NEW.parent_comment_id) THEN
      INSERT INTO notifications (
        user_id,
        actor_id,
        type,
        title,
        message,
        link
      )
      SELECT 
        c.user_id,
        NEW.user_id,
        'reply',
        'New reply to your comment',
        pr.name || ' replied to your comment',
        '/community/post/' || NEW.post_id
      FROM community_comments c
      LEFT JOIN profiles pr ON pr.id = NEW.user_id
      WHERE c.id = NEW.parent_comment_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_notify_comment
  AFTER INSERT ON community_comments
  FOR EACH ROW
  EXECUTE FUNCTION notify_on_comment();
```

### 2.4 Storage Configuration

#### 2.4.1 Supabase Storage Bucket

```sql
-- Create storage bucket for community post images
INSERT INTO storage.buckets (id, name, public)
VALUES ('community-post-images', 'community-post-images', true);

-- Storage policy: Anyone can view images
CREATE POLICY "Public images are viewable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'community-post-images');

-- Storage policy: Authenticated users can upload images
CREATE POLICY "Authenticated users can upload images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'community-post-images' 
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage policy: Users can delete their own images
CREATE POLICY "Users can delete own images"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'community-post-images'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );
```

## 3. Technology Stack

### 3.1 Frontend Technologies

| Technology | Version | Purpose |
|------------|---------|---------|
| React | 19.2.0 | UI framework |
| TanStack Router | 1.170.25 | File-based routing |
| TanStack Query | 5.101.1 | Data fetching & caching |
| Radix UI | Various | Accessible UI primitives |
| Tailwind CSS | 4.2.1 | Utility-first styling |
| Lucide React | 0.575.0 | Icon library |
| React Hook Form | 7.71.2 | Form management |
| Zod | 3.24.2 | Schema validation |
| Sonner | 2.0.7 | Toast notifications |

### 3.2 Backend Technologies

| Technology | Purpose |
|------------|---------|
| Supabase | Backend as a Service |
| PostgreSQL | Relational database |
| Supabase Auth | Authentication |
| Supabase Storage | File storage |
| Row Level Security | Data access control |

### 3.3 Development Tools

| Tool | Purpose |
|------|---------|
| TypeScript | Type safety |
| Vite | Build tool |
| ESLint | Code linting |
| Prettier | Code formatting |

## 4. Component Architecture

### 4.1 Page Components

#### 4.1.1 CommunityPage (`/src/routes/community/index.tsx`)

**Purpose:** Main community feed page

**State:**
- `searchQuery`: string (debounced)
- `sortBy`: 'latest' | 'popular'
- `selectedCategory`: CategoryType | 'All'
- `isCreatePostOpen`: boolean

**TanStack Query:**
```typescript
const { 
  data, 
  fetchNextPage, 
  hasNextPage,
  isLoading,
  error
} = useInfiniteQuery({
  queryKey: ['community-posts', sortBy, selectedCategory, searchQuery],
  queryFn: ({ pageParam = 0 }) => fetchCommunityPosts({
    sort: sortBy,
    category: selectedCategory === 'All' ? null : selectedCategory,
    search: searchQuery,
    limit: 20,
    offset: pageParam * 20
  }),
  getNextPageParam: (lastPage, pages) => 
    lastPage.length === 20 ? pages.length : undefined,
  staleTime: 5 * 60 * 1000, // 5 minutes cache
});
```

**JSX Structure:**
```tsx
<div className="container mx-auto px-4 py-8 max-w-4xl">
  <PageHeader />
  <CreatePostButton onClick={() => setIsCreatePostOpen(true)} />
  
  <FeedControls
    searchQuery={searchQuery}
    onSearchChange={setSearchQuery}
    sortBy={sortBy}
    onSortChange={setSortBy}
    selectedCategory={selectedCategory}
    onCategoryChange={setSelectedCategory}
  />
  
  <CommunityFeed
    posts={data?.pages.flatMap(page => page) ?? []}
    isLoading={isLoading}
    error={error}
    onLoadMore={fetchNextPage}
    hasMore={hasNextPage}
  />
  
  <CreatePostDialog
    open={isCreatePostOpen}
    onOpenChange={setIsCreatePostOpen}
  />
</div>
```

#### 4.1.2 PostDetailPage (`/src/routes/community/post/$id.tsx`)

**Purpose:** Individual post view with full comments

**TanStack Query:**
```typescript
const { data: post, isLoading } = useQuery({
  queryKey: ['community-post', postId],
  queryFn: () => fetchPostById(postId),
});

const { data: comments } = useQuery({
  queryKey: ['post-comments', postId],
  queryFn: () => fetchPostComments(postId),
  enabled: !!postId,
});
```

#### 4.1.3 ProducerProfile Enhancement (`/src/routes/producer/$username.tsx`)

**Purpose:** Add Community Posts section to existing producer profile

**Addition:**
```tsx
<CommunityPostsSection userId={producer.user_id} />
```

### 4.2 UI Components

#### 4.2.1 CommunityFeed (`/src/components/community/CommunityFeed.tsx`)

**Props:**
```typescript
interface CommunityFeedProps {
  posts: CommunityPost[];
  isLoading: boolean;
  error: Error | null;
  onLoadMore: () => void;
  hasMore: boolean;
}
```

**Implementation:**
```tsx
export function CommunityFeed({ 
  posts, 
  isLoading, 
  error, 
  onLoadMore, 
  hasMore 
}: CommunityFeedProps) {
  const { ref, inView } = useInView();
  
  useEffect(() => {
    if (inView && hasMore && !isLoading) {
      onLoadMore();
    }
  }, [inView, hasMore, isLoading, onLoadMore]);

  if (error) {
    return <ErrorState message="Failed to load posts" />;
  }

  if (isLoading && posts.length === 0) {
    return <PostSkeleton count={3} />;
  }

  if (posts.length === 0) {
    return <EmptyState />;
  }

  return (
    <div className="space-y-4">
      {posts.map(post => (
        <PostCard key={post.id} post={post} />
      ))}
      
      {hasMore && (
        <div ref={ref} className="py-4 text-center">
          {isLoading && <Spinner />}
        </div>
      )}
    </div>
  );
}
```

#### 4.2.2 PostCard (`/src/components/community/PostCard.tsx`)

**Props:**
```typescript
interface PostCardProps {
  post: CommunityPost;
}

interface CommunityPost {
  id: string;
  user_id: string;
  content: string;
  category: CategoryType;
  image_urls: string[];
  link_url?: string;
  link_metadata?: LinkMetadata;
  is_edited: boolean;
  created_at: string;
  author_name: string;
  author_username: string;
  author_avatar_url?: string;
  like_count: number;
  comment_count: number;
  user_has_liked: boolean;
}
```

**Implementation:**
```tsx
export function PostCard({ post }: PostCardProps) {
  const { user } = useAuth();
  const isAuthor = user?.id === post.user_id;
  const isAdmin = useIsAdmin();
  const [showComments, setShowComments] = useState(false);

  return (
    <Card className="overflow-hidden">
      <PostHeader
        authorName={post.author_name}
        authorUsername={post.author_username}
        authorAvatar={post.author_avatar_url}
        category={post.category}
        timestamp={post.created_at}
        isEdited={post.is_edited}
        isAuthor={isAuthor}
        isAdmin={isAdmin}
        postId={post.id}
      />
      
      <PostContent
        content={post.content}
        images={post.image_urls}
        linkUrl={post.link_url}
        linkMetadata={post.link_metadata}
      />
      
      <PostActions
        postId={post.id}
        likeCount={post.like_count}
        commentCount={post.comment_count}
        userHasLiked={post.user_has_liked}
        onToggleComments={() => setShowComments(!showComments)}
      />
      
      {showComments && (
        <CommentSection postId={post.id} />
      )}
    </Card>
  );
}
```

#### 4.2.3 CreatePostForm (`/src/components/community/CreatePostForm.tsx`)

**Props:**
```typescript
interface CreatePostFormProps {
  onSuccess: () => void;
  initialData?: Partial<CommunityPost>; // For edit mode
}
```

**Form Schema (Zod):**
```typescript
const createPostSchema = z.object({
  content: z.string()
    .min(1, "Post content is required")
    .max(5000, "Post content must be 5000 characters or less"),
  category: z.enum([
    'General Discussion',
    'Announcements',
    'Questions',
    'Beat Showcase',
    'Tips & Knowledge'
  ]),
  images: z.array(z.instanceof(File))
    .max(5, "Maximum 5 images allowed")
    .optional(),
  linkUrl: z.string().url().optional().or(z.literal('')),
});

type CreatePostFormData = z.infer<typeof createPostSchema>;
```

**Implementation:**
```tsx
export function CreatePostForm({ onSuccess, initialData }: CreatePostFormProps) {
  const { user } = useAuth();
  const isAdmin = useIsAdmin();
  
  const form = useForm<CreatePostFormData>({
    resolver: zodResolver(createPostSchema),
    defaultValues: {
      content: initialData?.content || '',
      category: initialData?.category || 'General Discussion',
      images: [],
      linkUrl: initialData?.link_url || '',
    },
  });

  const createPostMutation = useMutation({
    mutationFn: async (data: CreatePostFormData) => {
      // Upload images to Supabase Storage
      const imageUrls = await uploadPostImages(data.images || [], user.id);
      
      // Fetch link metadata if link provided
      const linkMetadata = data.linkUrl 
        ? await fetchLinkMetadata(data.linkUrl)
        : null;

      // Create post
      return supabase.from('community_posts').insert({
        user_id: user.id,
        content: data.content,
        category: data.category,
        image_urls: imageUrls,
        link_url: data.linkUrl || null,
        link_metadata: linkMetadata,
      }).select().single();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
      toast.success('Post created successfully');
      onSuccess();
    },
    onError: (error) => {
      toast.error('Failed to create post');
      console.error(error);
    },
  });

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit((data) => createPostMutation.mutate(data))}>
        <FormField
          control={form.control}
          name="content"
          render={({ field }) => (
            <FormItem>
              <FormLabel>What's on your mind?</FormLabel>
              <FormControl>
                <Textarea
                  {...field}
                  placeholder="Share your thoughts, beats, or questions..."
                  rows={6}
                  maxLength={5000}
                />
              </FormControl>
              <FormDescription>
                {field.value.length}/5000 characters
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="General Discussion">
                    General Discussion
                  </SelectItem>
                  <SelectItem value="Questions">Questions</SelectItem>
                  <SelectItem value="Beat Showcase">Beat Showcase</SelectItem>
                  <SelectItem value="Tips & Knowledge">
                    Tips & Knowledge
                  </SelectItem>
                  {isAdmin && (
                    <SelectItem value="Announcements">
                      Announcements
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <ImageUploadField control={form.control} name="images" />
        
        <FormField
          control={form.control}
          name="linkUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Link (optional)</FormLabel>
              <FormControl>
                <Input {...field} placeholder="https://..." />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button 
          type="submit" 
          disabled={createPostMutation.isPending}
          className="w-full"
        >
          {createPostMutation.isPending ? 'Posting...' : 'Post'}
        </Button>
      </form>
    </Form>
  );
}
```

#### 4.2.4 CommentSection (`/src/components/community/CommentSection.tsx`)

**Props:**
```typescript
interface CommentSectionProps {
  postId: string;
}
```

**Implementation:**
```tsx
export function CommentSection({ postId }: CommentSectionProps) {
  const { user } = useAuth();
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const { data: comments, isLoading } = useQuery({
    queryKey: ['post-comments', postId],
    queryFn: () => fetchPostComments(postId),
  });

  const createCommentMutation = useMutation({
    mutationFn: async ({ 
      content, 
      parentCommentId 
    }: { 
      content: string; 
      parentCommentId?: string;
    }) => {
      return supabase.from('community_comments').insert({
        post_id: postId,
        user_id: user.id,
        parent_comment_id: parentCommentId || null,
        content,
      }).select().single();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['post-comments', postId] });
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
      setReplyingTo(null);
    },
  });

  // Organize comments and replies
  const topLevelComments = comments?.filter(c => !c.parent_comment_id) || [];
  const repliesByComment = comments?.reduce((acc, comment) => {
    if (comment.parent_comment_id) {
      if (!acc[comment.parent_comment_id]) {
        acc[comment.parent_comment_id] = [];
      }
      acc[comment.parent_comment_id].push(comment);
    }
    return acc;
  }, {} as Record<string, Comment[]>) || {};

  return (
    <div className="border-t p-4 space-y-4">
      <CommentInput
        onSubmit={(content) => createCommentMutation.mutate({ content })}
        placeholder="Write a comment..."
      />

      {isLoading ? (
        <CommentSkeleton count={2} />
      ) : (
        <div className="space-y-3">
          {topLevelComments.map(comment => (
            <div key={comment.id}>
              <CommentItem
                comment={comment}
                onReply={() => setReplyingTo(comment.id)}
              />
              
              {replyingTo === comment.id && (
                <div className="ml-12 mt-2">
                  <CommentInput
                    onSubmit={(content) => 
                      createCommentMutation.mutate({ 
                        content, 
                        parentCommentId: comment.id 
                      })
                    }
                    onCancel={() => setReplyingTo(null)}
                    placeholder={`Reply to ${comment.author_name}...`}
                    autoFocus
                  />
                </div>
              )}
              
              {repliesByComment[comment.id]?.length > 0 && (
                <div className="ml-12 mt-2 space-y-2">
                  {repliesByComment[comment.id].map(reply => (
                    <CommentItem key={reply.id} comment={reply} isReply />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

#### 4.2.5 CategoryFilter (`/src/components/community/CategoryFilter.tsx`)

**Props:**
```typescript
interface CategoryFilterProps {
  selectedCategory: CategoryType | 'All';
  onCategoryChange: (category: CategoryType | 'All') => void;
}

type CategoryType = 
  | 'General Discussion'
  | 'Announcements'
  | 'Questions'
  | 'Beat Showcase'
  | 'Tips & Knowledge';
```

**Implementation:**
```tsx
export function CategoryFilter({ 
  selectedCategory, 
  onCategoryChange 
}: CategoryFilterProps) {
  const categories = [
    { value: 'All', label: 'All', icon: Grid3x3 },
    { value: 'General Discussion', label: 'Discussion', icon: MessageSquare },
    { value: 'Announcements', label: 'Announcements', icon: Megaphone },
    { value: 'Questions', label: 'Questions', icon: HelpCircle },
    { value: 'Beat Showcase', label: 'Showcase', icon: Music },
    { value: 'Tips & Knowledge', label: 'Tips', icon: Lightbulb },
  ];

  return (
    <Tabs value={selectedCategory} onValueChange={onCategoryChange}>
      <TabsList className="w-full justify-start overflow-x-auto">
        {categories.map(({ value, label, icon: Icon }) => (
          <TabsTrigger key={value} value={value} className="gap-2">
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
```

## 5. API Design

### 5.1 Query Hooks (TanStack Query)

#### 5.1.1 useCommunityPosts

```typescript
// /src/hooks/community/useCommunityPosts.ts
import { useInfiniteQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface FetchPostsParams {
  sort: 'latest' | 'popular';
  category?: string | null;
  search?: string;
  limit?: number;
  offset?: number;
}

export function useCommunityPosts(params: FetchPostsParams) {
  return useInfiniteQuery({
    queryKey: ['community-posts', params.sort, params.category, params.search],
    queryFn: async ({ pageParam = 0 }) => {
      const { data, error } = await supabase.rpc('get_community_feed', {
        p_user_id: (await supabase.auth.getUser()).data.user?.id || null,
        p_category: params.category || null,
        p_search: params.search || null,
        p_sort: params.sort,
        p_limit: params.limit || 20,
        p_offset: pageParam * (params.limit || 20),
      });

      if (error) throw error;
      return data;
    },
    getNextPageParam: (lastPage, allPages) => 
      lastPage.length === (params.limit || 20) ? allPages.length : undefined,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
```

#### 5.1.2 usePostComments

```typescript
// /src/hooks/community/usePostComments.ts
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function usePostComments(postId: string) {
  return useQuery({
    queryKey: ['post-comments', postId],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      
      const { data, error } = await supabase.rpc('get_post_comments', {
        p_post_id: postId,
        p_user_id: user?.id || null,
      });

      if (error) throw error;
      return data;
    },
    enabled: !!postId,
  });
}
```

#### 5.1.3 useToggleLike

```typescript
// /src/hooks/community/useToggleLike.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ 
      postId, 
      hasLiked 
    }: { 
      postId: string; 
      hasLiked: boolean;
    }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      if (hasLiked) {
        // Unlike
        const { error } = await supabase
          .from('community_post_likes')
          .delete()
          .eq('post_id', postId)
          .eq('user_id', user.id);
        
        if (error) throw error;
      } else {
        // Like
        const { error } = await supabase
          .from('community_post_likes')
          .insert({
            post_id: postId,
            user_id: user.id,
          });
        
        if (error) throw error;
      }
    },
    onMutate: async ({ postId, hasLiked }) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ['community-posts'] });
      
      const previousData = queryClient.getQueryData(['community-posts']);
      
      queryClient.setQueriesData(
        { queryKey: ['community-posts'] },
        (old: any) => {
          if (!old) return old;
          
          return {
            ...old,
            pages: old.pages.map((page: any) =>
              page.map((post: any) =>
                post.id === postId
                  ? {
                      ...post,
                      user_has_liked: !hasLiked,
                      like_count: post.like_count + (hasLiked ? -1 : 1),
                    }
                  : post
              )
            ),
          };
        }
      );
      
      return { previousData };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousData) {
        queryClient.setQueryData(['community-posts'], context.previousData);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });
}
```

#### 5.1.4 useCreatePost

```typescript
// /src/hooks/community/useCreatePost.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { uploadPostImages } from '@/lib/storage';
import { fetchLinkMetadata } from '@/lib/link-preview';

interface CreatePostData {
  content: string;
  category: string;
  images?: File[];
  linkUrl?: string;
}

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreatePostData) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      // Upload images
      const imageUrls = data.images?.length
        ? await uploadPostImages(data.images, user.id)
        : [];

      // Fetch link metadata
      const linkMetadata = data.linkUrl
        ? await fetchLinkMetadata(data.linkUrl)
        : null;

      // Create post
      const { data: post, error } = await supabase
        .from('community_posts')
        .insert({
          user_id: user.id,
          content: data.content,
          category: data.category,
          image_urls: imageUrls,
          link_url: data.linkUrl || null,
          link_metadata: linkMetadata,
        })
        .select()
        .single();

      if (error) throw error;
      return post;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });
}
```

#### 5.1.5 useCreateComment

```typescript
// /src/hooks/community/useCreateComment.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface CreateCommentData {
  postId: string;
  content: string;
  parentCommentId?: string;
}

export function useCreateComment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateCommentData) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: comment, error } = await supabase
        .from('community_comments')
        .insert({
          post_id: data.postId,
          user_id: user.id,
          parent_comment_id: data.parentCommentId || null,
          content: data.content,
        })
        .select()
        .single();

      if (error) throw error;
      return comment;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: ['post-comments', variables.postId] 
      });
      queryClient.invalidateQueries({ 
        queryKey: ['community-posts'] 
      });
    },
  });
}
```

#### 5.1.6 useDeletePost

```typescript
// /src/hooks/community/useDeletePost.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (postId: string) => {
      const { error } = await supabase
        .from('community_posts')
        .update({
          is_deleted: true,
          deleted_at: new Date().toISOString(),
        })
        .eq('id', postId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['community-posts'] });
    },
  });
}
```

### 5.2 Utility Functions

#### 5.2.1 Image Upload

```typescript
// /src/lib/storage/uploadPostImages.ts
import { supabase } from '@/integrations/supabase/client';

export async function uploadPostImages(
  images: File[], 
  userId: string
): Promise<string[]> {
  const uploadPromises = images.map(async (image, index) => {
    const fileExt = image.name.split('.').pop();
    const fileName = `${userId}/${Date.now()}-${index}.${fileExt}`;
    
    const { data, error } = await supabase.storage
      .from('community-post-images')
      .upload(fileName, image, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from('community-post-images')
      .getPublicUrl(data.path);

    return publicUrl;
  });

  return Promise.all(uploadPromises);
}
```

#### 5.2.2 Link Metadata Fetching

```typescript
// /src/lib/link-preview/fetchLinkMetadata.ts
export interface LinkMetadata {
  title?: string;
  description?: string;
  image?: string;
  domain?: string;
}

export async function fetchLinkMetadata(url: string): Promise<LinkMetadata> {
  try {
    const response = await fetch(`/api/link-preview?url=${encodeURIComponent(url)}`);
    
    if (!response.ok) {
      throw new Error('Failed to fetch link metadata');
    }
    
    const metadata = await response.json();
    return metadata;
  } catch (error) {
    console.error('Error fetching link metadata:', error);
    
    // Return basic metadata on error
    const urlObj = new URL(url);
    return {
      domain: urlObj.hostname,
    };
  }
}
```

#### 5.2.3 Link Preview API Endpoint

```typescript
// /src/routes/api/link-preview.ts
import { createAPIFileRoute } from '@tanstack/react-start/api';

export const Route = createAPIFileRoute('/api/link-preview')({
  GET: async ({ request }) => {
    const url = new URL(request.url).searchParams.get('url');
    
    if (!url) {
      return new Response('URL parameter is required', { status: 400 });
    }

    try {
      const response = await fetch(url);
      const html = await response.text();
      
      // Parse meta tags
      const titleMatch = html.match(/<meta property="og:title" content="([^"]*)"/) ||
                        html.match(/<title>([^<]*)<\/title>/);
      const descriptionMatch = html.match(/<meta property="og:description" content="([^"]*)"/)||
                               html.match(/<meta name="description" content="([^"]*)"/);
      const imageMatch = html.match(/<meta property="og:image" content="([^"]*)"/);
      
      const urlObj = new URL(url);
      
      const metadata = {
        title: titleMatch?.[1],
        description: descriptionMatch?.[1],
        image: imageMatch?.[1],
        domain: urlObj.hostname,
      };
      
      return new Response(JSON.stringify(metadata), {
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (error) {
      console.error('Error fetching link preview:', error);
      return new Response('Failed to fetch link preview', { status: 500 });
    }
  },
});
```

## 6. Routing Structure

### 6.1 TanStack Router File-based Routes

```
src/routes/
├── community/
│   ├── index.tsx              # Main feed page (/community)
│   └── post.$id.tsx           # Individual post page (/community/post/:id)
└── producer/
    └── $username.tsx          # Enhanced with community posts section
```

### 6.2 Route Definitions

#### 6.2.1 Community Feed Route

```typescript
// /src/routes/community/index.tsx
import { createFileRoute } from '@tanstack/react-router';
import { CommunityPage } from '@/components/community/CommunityPage';

export const Route = createFileRoute('/community/')({
  component: CommunityPage,
  meta: () => [
    { title: 'Community | Hitxlab' },
    { name: 'description', content: 'Join the Hitxlab community' },
  ],
});
```

#### 6.2.2 Post Detail Route

```typescript
// /src/routes/community/post.$id.tsx
import { createFileRoute } from '@tanstack/react-router';
import { PostDetailPage } from '@/components/community/PostDetailPage';

export const Route = createFileRoute('/community/post/$id')({
  component: PostDetailPage,
  loader: async ({ params }) => {
    // Prefetch post data
    const post = await queryClient.fetchQuery({
      queryKey: ['community-post', params.id],
      queryFn: () => fetchPostById(params.id),
    });
    return { post };
  },
  meta: ({ loaderData }) => [
    { title: `${loaderData.post.author_name}'s Post | Hitxlab` },
  ],
});
```

## 7. State Management Patterns

### 7.1 TanStack Query Configuration

```typescript
// /src/lib/query-client.ts
import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
```

### 7.2 Optimistic Updates Pattern

**Example: Toggle Like**

```typescript
onMutate: async ({ postId, hasLiked }) => {
  // Cancel outgoing refetches
  await queryClient.cancelQueries({ queryKey: ['community-posts'] });
  
  // Snapshot previous value
  const previousData = queryClient.getQueryData(['community-posts']);
  
  // Optimistically update
  queryClient.setQueriesData(
    { queryKey: ['community-posts'] },
    (old: InfiniteData<CommunityPost[]>) => {
      if (!old) return old;
      
      return {
        ...old,
        pages: old.pages.map(page =>
          page.map(post =>
            post.id === postId
              ? {
                  ...post,
                  user_has_liked: !hasLiked,
                  like_count: post.like_count + (hasLiked ? -1 : 1),
                }
              : post
          )
        ),
      };
    }
  );
  
  return { previousData };
},
onError: (err, variables, context) => {
  // Rollback on error
  if (context?.previousData) {
    queryClient.setQueryData(['community-posts'], context.previousData);
  }
},
```

### 7.3 Query Invalidation Strategy

**Invalidation Rules:**

1. **Create Post:** Invalidate all `community-posts` queries
2. **Update Post:** Invalidate `community-posts` and specific post
3. **Delete Post:** Invalidate `community-posts`
4. **Like/Unlike:** Optimistic update + invalidate on settle
5. **Create Comment:** Invalidate `post-comments` and `community-posts`
6. **Delete Comment:** Invalidate `post-comments` and `community-posts`

## 8. File Upload Handling

### 8.1 Image Upload Flow

```typescript
// /src/components/community/ImageUploadField.tsx
import { useDropzone } from 'react-dropzone';

interface ImageUploadFieldProps {
  control: Control<any>;
  name: string;
}

export function ImageUploadField({ control, name }: ImageUploadFieldProps) {
  const { field } = useController({ control, name });
  const [previews, setPreviews] = useState<string[]>([]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.webp'],
    },
    maxFiles: 5,
    maxSize: 5 * 1024 * 1024, // 5MB
    onDrop: (acceptedFiles) => {
      field.onChange(acceptedFiles);
      
      // Create previews
      const newPreviews = acceptedFiles.map(file => 
        URL.createObjectURL(file)
      );
      setPreviews(newPreviews);
    },
  });

  const removeImage = (index: number) => {
    const newFiles = [...field.value];
    newFiles.splice(index, 1);
    field.onChange(newFiles);
    
    const newPreviews = [...previews];
    URL.revokeObjectURL(newPreviews[index]);
    newPreviews.splice(index, 1);
    setPreviews(newPreviews);
  };

  return (
    <div>
      <div
        {...getRootProps()}
        className={cn(
          'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition',
          isDragActive ? 'border-primary bg-primary/5' : 'border-border',
          field.value?.length >= 5 && 'opacity-50 cursor-not-allowed'
        )}
      >
        <input {...getInputProps()} disabled={field.value?.length >= 5} />
        <ImageIcon className="mx-auto h-12 w-12 text-muted-foreground" />
        <p className="mt-2 text-sm text-muted-foreground">
          {isDragActive
            ? 'Drop images here...'
            : 'Drag & drop images, or click to select'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Max 5 images, 5MB each
        </p>
      </div>

      {previews.length > 0 && (
        <div className="grid grid-cols-5 gap-2 mt-4">
          {previews.map((preview, index) => (
            <div key={index} className="relative aspect-square">
              <img
                src={preview}
                alt={`Preview ${index + 1}`}
                className="w-full h-full object-cover rounded-lg"
              />
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="absolute top-1 right-1 h-6 w-6"
                onClick={() => removeImage(index)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
```

### 8.2 Image Optimization

```typescript
// /src/lib/storage/optimizeImage.ts
export async function optimizeImage(file: File): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    img.onload = () => {
      // Max dimensions
      const MAX_WIDTH = 1200;
      const MAX_HEIGHT = 1200;

      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > MAX_WIDTH) {
          height *= MAX_WIDTH / width;
          width = MAX_WIDTH;
        }
      } else {
        if (height > MAX_HEIGHT) {
          width *= MAX_HEIGHT / height;
          height = MAX_HEIGHT;
        }
      }

      canvas.width = width;
      canvas.height = height;
      ctx?.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('Failed to optimize image'));
            return;
          }
          
          const optimizedFile = new File([blob], file.name, {
            type: 'image/jpeg',
            lastModified: Date.now(),
          });
          
          resolve(optimizedFile);
        },
        'image/jpeg',
        0.9
      );
    };

    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
```

## 9. Notification Integration

### 9.1 Notification Types

```typescript
// /src/types/notifications.ts
export interface CommunityNotification {
  id: string;
  user_id: string;
  actor_id: string;
  type: 'like' | 'comment' | 'reply';
  title: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}
```

### 9.2 Notification Hooks Enhancement

```typescript
// /src/hooks/useNotifications.ts (enhancement)
export function useNotifications() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data;
    },
    refetchInterval: 30000, // Poll every 30 seconds
  });

  const unread = data?.filter(n => !n.is_read).length || 0;

  const markRead = useMutation({
    mutationFn: async (notificationId: string) => {
      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllRead = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  return {
    items: data || [],
    loading: isLoading,
    error,
    unread,
    markRead: markRead.mutate,
    markAllRead: markAllRead.mutate,
  };
}
```

### 9.3 Real-time Notification Updates

```typescript
// /src/hooks/useRealtimeNotifications.ts
import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';

export function useRealtimeNotifications() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const { data: { user } } = supabase.auth.getUser();
    if (!user) return;

    const channel = supabase
      .channel('notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          // Invalidate notifications query
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
          
          // Show toast notification
          toast.info(payload.new.title, {
            description: payload.new.message,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [queryClient]);
}
```

## 10. Performance Optimizations

### 10.1 Lazy Loading Images

```typescript
// /src/components/community/LazyImage.tsx
import { useState, useEffect, useRef } from 'react';

interface LazyImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function LazyImage({ src, alt, className }: LazyImageProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [isInView, setIsInView] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!imgRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '100px' }
    );

    observer.observe(imgRef.current);

    return () => observer.disconnect();
  }, []);

  return (
    <div ref={imgRef} className={cn('relative bg-muted', className)}>
      {isInView && (
        <>
          {!isLoaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          )}
          <img
            src={src}
            alt={alt}
            onLoad={() => setIsLoaded(true)}
            className={cn(
              'transition-opacity duration-300',
              isLoaded ? 'opacity-100' : 'opacity-0',
              className
            )}
          />
        </>
      )}
    </div>
  );
}
```

### 10.2 Debounced Search

```typescript
// /src/hooks/useDebounce.ts
import { useEffect, useState } from 'react';

export function useDebounce<T>(value: T, delay: number = 500): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      clearTimeout(handler);
    };
  }, [value, delay]);

  return debouncedValue;
}

// Usage in CommunityPage
const [searchQuery, setSearchQuery] = useState('');
const debouncedSearch = useDebounce(searchQuery, 500);

const { data } = useCommunityPosts({
  sort: sortBy,
  category: selectedCategory,
  search: debouncedSearch, // Use debounced value
});
```

### 10.3 Virtual Scrolling (Optional for large lists)

```typescript
// /src/components/community/VirtualizedFeed.tsx
import { useVirtualizer } from '@tanstack/react-virtual';

export function VirtualizedFeed({ posts }: { posts: CommunityPost[] }) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: posts.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 400, // Estimated post card height
    overscan: 5,
  });

  return (
    <div ref={parentRef} className="h-screen overflow-auto">
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => (
          <div
            key={virtualRow.index}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              transform: `translateY(${virtualRow.start}px)`,
            }}
          >
            <PostCard post={posts[virtualRow.index]} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

## 11. Responsive Design

### 11.1 Breakpoints (Tailwind CSS)

```typescript
// tailwind.config.js breakpoints (default)
{
  screens: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1536px',
  }
}
```

### 11.2 Responsive Component Example

```tsx
// PostCard responsive layout
<Card className="overflow-hidden">
  {/* Mobile: Stack vertically */}
  {/* Desktop: Wider layout */}
  <div className="p-4 md:p-6">
    {/* Header */}
    <div className="flex items-start gap-3">
      <Avatar className="h-10 w-10 md:h-12 md:w-12">
        {/* ... */}
      </Avatar>
      <div className="flex-1 min-w-0">
        {/* Text truncates on small screens */}
        <p className="font-semibold truncate">{author}</p>
      </div>
    </div>

    {/* Content */}
    <div className="mt-4">
      {/* Text: smaller on mobile, larger on desktop */}
      <p className="text-sm md:text-base whitespace-pre-wrap">
        {content}
      </p>
    </div>

    {/* Images: 1 column on mobile, 2-3 on desktop */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mt-4">
      {images.map((img, i) => (
        <LazyImage key={i} src={img} alt="" />
      ))}
    </div>

    {/* Actions: Compact on mobile */}
    <div className="flex items-center gap-4 mt-4 text-sm">
      <Button variant="ghost" size="sm" className="gap-2">
        <Heart className="h-4 w-4" />
        <span className="hidden sm:inline">{likeCount}</span>
        <span className="sm:hidden">{likeCount}</span>
      </Button>
      {/* ... */}
    </div>
  </div>
</Card>
```

### 11.3 Mobile Navigation

```tsx
// Add Community link to Navbar
<NavLink to="/community" className="flex items-center gap-2">
  <Users className="h-5 w-5" />
  <span className="hidden md:inline">Community</span>
</NavLink>
```

## 12. Admin Features

### 12.1 Admin Check Hook

```typescript
// /src/hooks/useIsAdmin.ts
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export function useIsAdmin() {
  const { data: isAdmin } = useQuery({
    queryKey: ['is-admin'],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return false;

      const { data, error } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .eq('role', 'admin')
        .maybeSingle();

      if (error) throw error;
      return !!data;
    },
    staleTime: Infinity, // Admin status rarely changes
  });

  return isAdmin || false;
}
```

### 12.2 Admin Actions Component

```tsx
// /src/components/community/AdminActions.tsx
interface AdminActionsProps {
  postId?: string;
  commentId?: string;
  onDelete: () => void;
}

export function AdminActions({ 
  postId, 
  commentId, 
  onDelete 
}: AdminActionsProps) {
  const isAdmin = useIsAdmin();
  const [showConfirm, setShowConfirm] = useState(false);

  if (!isAdmin) return null;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon">
            <Shield className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onClick={() => setShowConfirm(true)}
            className="text-destructive"
          >
            <Trash className="h-4 w-4 mr-2" />
            Delete {postId ? 'Post' : 'Comment'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this {postId ? 'post' : 'comment'}.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                onDelete();
                setShowConfirm(false);
              }}
              className="bg-destructive text-destructive-foreground"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
```

### 12.3 Announcement Badge

```tsx
// /src/components/community/CategoryBadge.tsx
interface CategoryBadgeProps {
  category: CategoryType;
}

export function CategoryBadge({ category }: CategoryBadgeProps) {
  const isAnnouncement = category === 'Announcements';

  return (
    <Badge
      variant={isAnnouncement ? 'default' : 'secondary'}
      className={cn(
        isAnnouncement && 'bg-gradient-to-r from-purple-500 to-pink-500'
      )}
    >
      {category}
    </Badge>
  );
}
```

## 13. Testing Strategy

### 13.1 Component Tests

```typescript
// /src/components/community/__tests__/PostCard.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PostCard } from '../PostCard';

describe('PostCard', () => {
  const mockPost = {
    id: '1',
    user_id: 'user-1',
    content: 'Test post content',
    category: 'General Discussion',
    image_urls: [],
    is_edited: false,
    created_at: new Date().toISOString(),
    author_name: 'John Doe',
    author_username: 'johndoe',
    author_avatar_url: null,
    like_count: 5,
    comment_count: 3,
    user_has_liked: false,
  };

  it('renders post content', () => {
    render(<PostCard post={mockPost} />);
    expect(screen.getByText('Test post content')).toBeInTheDocument();
  });

  it('shows like count', () => {
    render(<PostCard post={mockPost} />);
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('toggles like on button click', async () => {
    const user = userEvent.setup();
    render(<PostCard post={mockPost} />);
    
    const likeButton = screen.getByRole('button', { name: /like/i });
    await user.click(likeButton);
    
    await waitFor(() => {
      expect(screen.getByText('6')).toBeInTheDocument();
    });
  });
});
```

### 13.2 Integration Tests

```typescript
// /src/components/community/__tests__/CommunityFeed.integration.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { CommunityPage } from '../CommunityPage';
import { createTestQueryClient } from '@/test/utils';

describe('CommunityFeed Integration', () => {
  it('loads and displays posts', async () => {
    const queryClient = createTestQueryClient();
    
    render(
      <QueryClientProvider client={queryClient}>
        <CommunityPage />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
    });

    expect(screen.getByText(/Test post/i)).toBeInTheDocument();
  });
});
```

## 14. Security Considerations

### 14.1 Content Sanitization

```typescript
// /src/lib/sanitize.ts
import DOMPurify from 'dompurify';

export function sanitizeHtml(dirty: string): string {
  return DOMPurify.sanitize(dirty, {
    ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'br'],
    ALLOWED_ATTR: ['href', 'target', 'rel'],
  });
}

// Usage in PostContent
<div 
  className="prose prose-sm"
  dangerouslySetInnerHTML={{ 
    __html: sanitizeHtml(content) 
  }}
/>
```

### 14.2 Rate Limiting (Supabase Edge Functions)

```typescript
// /supabase/functions/create-post/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const RATE_LIMIT = 10; // posts per hour
const RATE_WINDOW = 3600; // 1 hour in seconds

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const { user } = await supabase.auth.getUser(
    req.headers.get('Authorization')?.split(' ')[1]
  );

  if (!user) {
    return new Response('Unauthorized', { status: 401 });
  }

  // Check rate limit
  const { count } = await supabase
    .from('community_posts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', new Date(Date.now() - RATE_WINDOW * 1000).toISOString());

  if (count && count >= RATE_LIMIT) {
    return new Response('Rate limit exceeded', { status: 429 });
  }

  // Proceed with post creation...
});
```

### 14.3 XSS Protection

- All user content is escaped by React by default
- Use `dangerouslySetInnerHTML` only with sanitized content
- Validate and sanitize URLs before rendering
- Use Content Security Policy headers

## 15. Deployment Checklist

### 15.1 Database Setup

- [ ] Run all table creation migrations
- [ ] Create indexes for performance
- [ ] Enable RLS on all tables
- [ ] Create all RLS policies
- [ ] Create database functions and triggers
- [ ] Create storage bucket with policies
- [ ] Test RLS policies with different user roles

### 15.2 Frontend Setup

- [ ] Install dependencies
- [ ] Configure environment variables
- [ ] Generate route types (`npm run generate`)
- [ ] Build application (`npm run build`)
- [ ] Test all routes in production mode

### 15.3 Testing

- [ ] Test post creation flow
- [ ] Test comment and reply flow
- [ ] Test like/unlike functionality
- [ ] Test image upload
- [ ] Test notifications
- [ ] Test admin moderation features
- [ ] Test responsive design on mobile
- [ ] Test infinite scroll pagination
- [ ] Test search and filtering

### 15.4 Performance

- [ ] Verify query caching works
- [ ] Test infinite scroll performance
- [ ] Check image lazy loading
- [ ] Verify optimistic updates
- [ ] Test with large datasets (100+ posts)

### 15.5 Security

- [ ] Verify RLS policies block unauthorized access
- [ ] Test admin-only features require admin role
- [ ] Verify image upload restrictions
- [ ] Check content sanitization
- [ ] Test rate limiting (if implemented)

## 16. Future Enhancements

### 16.1 Phase 2 Features

1. **Post Reactions** (beyond likes)
   - Multiple reaction types (love, laugh, insightful)
   - Reaction counts and user lists

2. **Rich Text Editor**
   - Bold, italic, links
   - Mentions (@username)
   - Hashtags (#tag)

3. **Post Bookmarks**
   - Save posts for later
   - Bookmark collection page

4. **Advanced Search**
   - Filter by date range
   - Filter by user
   - Search within category

5. **User Reputation System**
   - Points for contributions
   - Badges and achievements
   - Leaderboard

### 16.2 Phase 3 Features

1. **Live Streaming Integration**
   - Stream beat-making sessions
   - Live chat

2. **Community Challenges**
   - Weekly beat challenges
   - Voting system
   - Prize system

3. **Direct Messaging**
   - Private conversations
   - Group chats

4. **Analytics Dashboard**
   - Post performance metrics
   - Engagement analytics
   - Follower growth

---

## Document Metadata

- **Version:** 1.0
- **Last Updated:** 2026
- **Author:** Kiro AI
- **Status:** Ready for Implementation
- **Related Documents:** 
  - Requirements: `.kiro/specs/community-feed/requirements.md`
  - Tasks: `.kiro/specs/community-feed/tasks.md` (to be created)
