# Community Feed - Corrected Implementation Plan

## ✅ Completed: Audit & Planning

- [x] Comprehensive codebase audit (see AUDIT-FINDINGS.md)
- [x] Identified all incorrect assumptions in design doc
- [x] Created corrected database migration
- [x] Documented security concerns and solutions

---

## 📋 Phase 1: Database Foundation (READY TO EXECUTE)

### File Created
✅ `supabase/migrations/20261201093608_create_community_feed.sql`

### What It Does
1. **Creates 4 tables:**
   - `community_posts` - Main posts table (simplified, no categories)
   - `community_post_likes` - Like tracking (prevents duplicates)
   - `community_post_comments` - Comments with 1-level nesting
   - `user_post_rate_limits` - Spam prevention

2. **Creates indexes** for performance on common queries

3. **Implements RLS policies** matching Hitxlab patterns:
   - Public read access (anyone can view)
   - Authenticated write access (logged-in users)
   - Owner-based updates/deletes
   - Admin override for moderation

4. **Creates storage bucket** `community-media`:
   - 10MB file size limit
   - Supports images and videos
   - Public read, authenticated upload to own folder

5. **Rate limiting functions:**
   - Max 10 posts per hour per user
   - Max 50 comments per hour per user
   - Enforced at database level

### How to Apply

```bash
# Option 1: Using Supabase CLI (recommended)
cd /path/to/beat-boutique-hq
supabase db push

# Option 2: Manual application
# 1. Copy content of migration file
# 2. Go to Supabase Dashboard → SQL Editor
# 3. Paste and run the SQL
# 4. Verify no errors

# Option 3: Using psql
psql $DATABASE_URL < supabase/migrations/20261201093608_create_community_feed.sql
```

### Verification Queries

```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE 'community%';

-- Check RLS enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename LIKE 'community%';

-- Check storage bucket
SELECT * FROM storage.buckets WHERE id = 'community-media';

-- Test rate limit function
SELECT public.check_post_rate_limit('your-user-id'::uuid);
```

---

## 📋 Phase 2: Backend Implementation

### Files to Create

#### 1. `src/lib/sanitize.ts` - Content sanitization
```typescript
import DOMPurify from 'dompurify';

export function sanitizePostContent(content: string): string;
export function extractUrls(content: string): string[];
export function isLikelySpam(content: string): boolean;
```

**Purpose:** Prevent XSS attacks and spam

#### 2. `src/lib/community.server.ts` - Server-side logic
```typescript
// Admin check (reuse existing pattern)
export async function isAdminUser(userId: string): Promise<boolean>;

// Post creation with rate limiting
export async function createPost(userId: string, data: CreatePostInput): Promise<Post>;

// Delete post (admin or owner)
export async function deletePost(postId: string, userId: string): Promise<void>;

// Media upload
export async function uploadPostMedia(files: File[], userId: string): Promise<string[]>;
```

**Purpose:** Business logic, security checks, rate limiting enforcement

#### 3. `src/lib/community.functions.ts` - Client-callable server functions
```typescript
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const createPostFn = createServerFn()
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    // Call server logic
  });

export const deletePostFn = createServerFn()...
export const likePostFn = createServerFn()...
export const createCommentFn = createServerFn()...
```

**Purpose:** Secure API endpoints that client can call

#### 4. `src/lib/useCommunityFeed.ts` - Data fetching hook
```typescript
export function useCommunityFeed(filters?: FeedFilters) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(true);
  
  // Load posts
  // Load more (infinite scroll)
  // Realtime subscription for new posts
  
  return { posts, loading, hasMore, loadMore, refresh };
}
```

**Purpose:** Match existing Hitxlab pattern (useState + useEffect, NOT React Query)

#### 5. `src/lib/usePostLike.ts` - Like/unlike logic
```typescript
export function usePostLike(postId: string) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  
  // Check if user liked this post
  // Toggle like/unlike
  // Optimistic UI updates
  // Realtime subscription for like count changes
  
  return { liked, count, busy, toggle };
}
```

**Purpose:** Reuse pattern from existing `useBeatLike` hook

---

## 📋 Phase 3: UI Components

### Component Structure
```
src/components/community/
├── PostCard.tsx              # Main post display (copy BeatCard pattern)
├── PostHeader.tsx            # Author info, timestamp, actions menu
├── PostContent.tsx           # Text content, media gallery
├── PostActions.tsx           # Like, comment, share buttons
├── MediaGallery.tsx          # Image/video grid with lightbox
├── CreatePostForm.tsx        # Post creation modal/page
├── MediaUploader.tsx         # Drag-drop media upload
├── CommentSection.tsx        # Comment list + input
├── CommentItem.tsx           # Single comment with replies
├── CommentInput.tsx          # Text input for comments
└── EmptyState.tsx            # No posts placeholder
```

### Key Patterns to Follow

1. **Copy existing components:**
   - `PostCard.tsx` ← `BeatCard.tsx`
   - `MediaGallery.tsx` ← Image display patterns from beats
   - Comment system ← Similar to negotiation messages UI

2. **Use existing UI components:**
   - `Dialog` for create post modal
   - `Card` for post containers
   - `Button`, `Input`, `Textarea` for forms
   - `Avatar` for user profile pictures
   - `DropdownMenu` for post actions
   - `Separator` for visual divisions

3. **Form validation:**
   - React Hook Form + Zod (existing pattern)
   - Character counters
   - File type/size validation

4. **Media upload:**
   - Reuse `uploadWithProgress` utility
   - Show upload progress bars
   - Multiple file selection
   - Preview before upload

---

## 📋 Phase 4: Routing & Navigation

### Routes to Create

#### 1. `src/routes/community/index.tsx` - Feed page
```typescript
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/community/")({
  component: CommunityPage,
});

function CommunityPage() {
  const { posts, loading, loadMore, hasMore } = useCommunityFeed();
  
  return (
    <div>
      <CreatePostButton />
      {posts.map(post => <PostCard key={post.id} post={post} />)}
      {hasMore && <LoadMoreButton onClick={loadMore} />}
    </div>
  );
}
```

#### 2. `src/routes/community/post.$id.tsx` - Post detail
```typescript
export const Route = createFileRoute("/community/post/$id")({
  component: PostDetailPage,
});

function PostDetailPage() {
  const { id } = Route.useParams();
  const [post, setPost] = useState<Post | null>(null);
  
  // Fetch post by ID
  // Show full comment section
  
  return (
    <div>
      <PostCard post={post} expanded />
      <CommentSection postId={id} />
    </div>
  );
}
```

### Navigation Integration

**Update `src/components/Navbar.tsx`:**
```typescript
<Link to="/community" className="nav-link">
  <Users className="h-5 w-5" />
  <span>Community</span>
</Link>
```

**Position:** Between "Producers" and "Sample Packs"

---

## 📋 Phase 5: Notifications Integration

### Extend Notification Types

**Update `src/lib/engagement.ts`:**
```typescript
export type NotificationType = 
  | 'like'           // Beat like (existing)
  | 'follow'         // Producer follow (existing)
  | 'moderation'     // Admin action (existing)
  | 'post_like'      // NEW: Post liked
  | 'post_comment'   // NEW: Post commented
  | 'comment_reply'; // NEW: Comment replied
```

### Create Notifications Manually

**When user likes a post:**
```typescript
// In likePostFn handler
if (postAuthorId !== userId) {
  await supabase.from("notifications").insert({
    user_id: postAuthorId,
    type: "post_like",
    title: "New like on your post",
    message: `${userName} liked your post`,
    link: `/community/post/${postId}`,
    actor_id: userId,
  });
}
```

**When user comments:**
```typescript
await supabase.from("notifications").insert({
  user_id: postAuthorId,
  type: "post_comment",
  title: "New comment",
  message: `${userName} commented on your post`,
  link: `/community/post/${postId}`,
  actor_id: userId,
});
```

### Update NotificationsPanel

**Update `src/components/NotificationsPanel.tsx`:**
- Add icon for `post_like` (Heart)
- Add icon for `post_comment` (MessageSquare)
- Add icon for `comment_reply` (Reply)
- Ensure links work: `/community/post/:id`

---

## 📋 Phase 6: Admin Moderation

### Admin Dashboard Extension

**Create `src/routes/admin/community.tsx`:**
```typescript
export const Route = createFileRoute("/admin/community")({
  beforeLoad: async ({ context }) => {
    // Check if admin
    if (!context.user) throw redirect({ to: "/auth" });
    // Server-side admin check will happen in data fetching
  },
  component: AdminCommunityPage,
});

function AdminCommunityPage() {
  // Fetch all posts (admins can see all)
  // Show delete, pin, takedown actions
  // Filter by flagged posts
  // User management (ban from posting)
  
  return <AdminCommunityDashboard />;
}
```

### Admin Actions

1. **Delete any post** - Already handled by RLS policy
2. **Pin post to top** - Update `is_pinned = true`
3. **Ban user from posting** - Create `user_bans` table (future)
4. **View reported content** - Create `post_reports` table (future)

---

## 📋 Phase 7: Testing

### Manual Testing Checklist

**Authentication:**
- [ ] Logged-out users can view posts
- [ ] Logged-out users cannot create posts
- [ ] Logged-in users can create posts
- [ ] Only post authors can edit/delete their posts
- [ ] Admins can delete any post

**Posts:**
- [ ] Create post with text only
- [ ] Create post with text + images (1-5)
- [ ] Create post with text + beat link
- [ ] Edit post content
- [ ] Delete post
- [ ] Posts show correct author info

**Likes:**
- [ ] Like a post
- [ ] Unlike a post
- [ ] Cannot like same post twice
- [ ] Like count updates correctly
- [ ] Notifications sent to post author (not self)

**Comments:**
- [ ] Add comment to post
- [ ] Reply to comment
- [ ] Cannot reply to reply (max 1 level)
- [ ] Edit own comment
- [ ] Delete own comment
- [ ] Notifications sent for comments

**Rate Limiting:**
- [ ] Cannot create >10 posts in 1 hour
- [ ] Cannot create >50 comments in 1 hour
- [ ] Rate limit resets after 1 hour
- [ ] Clear error message shown

**Media Upload:**
- [ ] Upload 1 image
- [ ] Upload 5 images
- [ ] Cannot upload >10MB file
- [ ] Cannot upload invalid file type
- [ ] Progress bar shows during upload
- [ ] Images display correctly in post

**Realtime:**
- [ ] New posts appear without refresh
- [ ] Like counts update in realtime
- [ ] New comments appear in realtime
- [ ] Notifications arrive in realtime

**Admin:**
- [ ] Admin can delete any post
- [ ] Admin can pin posts
- [ ] Pinned posts show at top
- [ ] Admin dashboard shows all posts

### Security Testing

- [ ] XSS: Try posting `<script>alert('xss')</script>` (should be sanitized)
- [ ] SQL Injection: Try posting `'; DROP TABLE community_posts; --` (should be safe)
- [ ] Rate limit bypass: Try rapid-fire posts (should be blocked)
- [ ] RLS: Try accessing other users' posts via API (should respect policies)
- [ ] File upload: Try uploading `.exe` file (should be rejected)
- [ ] File size: Try uploading 50MB file (should be rejected)

---

## 🚀 Deployment Checklist

### Pre-Deployment

- [ ] Run migration in development environment
- [ ] Test all features thoroughly
- [ ] Run Lighthouse audit (performance, accessibility)
- [ ] Test on mobile devices
- [ ] Review and fix any console errors
- [ ] Check for memory leaks
- [ ] Verify no breaking changes to existing features

### Deployment Steps

1. **Apply database migration:**
   ```bash
   supabase db push  # or run SQL in Supabase dashboard
   ```

2. **Verify migration success:**
   ```sql
   SELECT * FROM community_posts LIMIT 1;
   ```

3. **Deploy frontend:**
   ```bash
   npm run build
   git add .
   git commit -m "feat: add community feed feature"
   git push origin main
   ```

4. **Verify deployment:**
   - Visit `/community` on production
   - Create a test post
   - Like the test post
   - Add a test comment
   - Check notifications work

5. **Monitor for errors:**
   - Check Supabase logs for database errors
   - Check Vercel logs for application errors
   - Monitor error reporting (Sentry, if configured)

### Post-Deployment

- [ ] Create announcement post about new feature
- [ ] Monitor user engagement
- [ ] Collect feedback
- [ ] Watch for spam/abuse
- [ ] Adjust rate limits if needed

---

## 📊 Success Metrics

**Week 1:**
- 50+ posts created
- 100+ comments
- 500+ likes
- 0 critical bugs

**Month 1:**
- 500+ posts
- 1000+ comments
- Active daily users
- <1% spam rate

---

## 🐛 Known Limitations & Future Enhancements

### Current Limitations
1. No post editing (only delete and recreate)
2. No comment editing (only delete)
3. No image compression (uploads as-is)
4. No video processing (uploaded directly)
5. No hashtag search
6. No @mentions autocomplete
7. No post bookmarking
8. No trending/popular sort

### Future Enhancements (Post-MVP)
1. **Rich text editor** - Bold, italic, links
2. **@mentions** - Tag other users
3. **Hashtags** - Searchable tags
4. **Post editing** - Edit content after posting
5. **Image compression** - Optimize uploads
6. **Video transcoding** - Convert to web-friendly format
7. **Post reporting** - User-flagged content
8. **Moderation queue** - Review flagged posts
9. **User reputation** - Points for quality contributions
10. **Advanced search** - Filter by user, date, beat, tag

---

## 📞 Support & Troubleshooting

### Common Issues

**Issue:** Migration fails with "relation already exists"
**Solution:** Tables may already exist. Drop them first or use `IF NOT EXISTS`

**Issue:** RLS policies block legitimate requests
**Solution:** Check policy with `EXPLAIN` and verify auth.uid() is set

**Issue:** Rate limiting too aggressive
**Solution:** Adjust limits in `check_post_rate_limit` function

**Issue:** Images not uploading
**Solution:** Check storage bucket exists and policies are correct

**Issue:** Notifications not appearing
**Solution:** Verify realtime subscription is active and notification inserted

### Debug Queries

```sql
-- Check RLS policies
SELECT * FROM pg_policies WHERE tablename = 'community_posts';

-- Check if user is authenticated
SELECT auth.uid();

-- Check rate limits
SELECT * FROM user_post_rate_limits WHERE user_id = 'your-id';

-- Check storage objects
SELECT * FROM storage.objects WHERE bucket_id = 'community-media' LIMIT 10;
```

---

## ✅ Ready to Begin

**Next Action:** Apply Phase 1 migration and verify success

```bash
# Navigate to project
cd /Users/user/Documents/beats_market/newone/beat-boutique-hq

# Apply migration
supabase db push

# Or manually in Supabase Dashboard SQL Editor
# Copy content from: supabase/migrations/20261201093608_create_community_feed.sql
```

Once Phase 1 is confirmed working, proceed to Phase 2 (Backend Implementation).
