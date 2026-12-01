# Community Feed - Audit Findings & Corrections

## Critical Corrections Required

### 1. ❌ WRONG: TanStack Query Patterns in Design Doc
**Issue:** Design document assumes React Query usage, but Hitxlab uses **direct Supabase calls + custom hooks**

**Current Pattern:**
```typescript
// Actual Hitxlab pattern
const [data, setData] = useState<Beat[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchData = async () => {
    const { data } = await supabase.from("beats").select("*");
    setData(data || []);
    setLoading(false);
  };
  fetchData();
}, []);
```

**NOT Used:**
```typescript
// Design doc assumed this (WRONG)
const { data } = useQuery({ queryKey: ['beats'], queryFn: fetchBeats });
```

**Action:** Rewrite all data fetching to use direct Supabase + useState/useEffect pattern

---

### 2. ❌ WRONG: Database Schema Assumptions

**Issue:** Design doc created overly complex schema that doesn't match Hitxlab patterns

**Problems:**
- Assumed `title` field for posts (Hitxlab uses just `content`)
- Complex `link_metadata` JSONB (not needed initially)
- `is_edited` tracking (not used in existing tables)
- Category system too rigid (use tags instead)

**Corrected Schema:**
```sql
CREATE TABLE community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL CHECK (char_length(content) >= 1 AND char_length(content) <= 5000),
  media_urls text[] DEFAULT '{}',
  beat_id uuid REFERENCES beats(id) ON DELETE SET NULL,  -- Optional link to beat
  tags text[] DEFAULT '{}',  -- Flexible tagging (not rigid categories)
  likes_count int DEFAULT 0,
  comments_count int DEFAULT 0,
  is_pinned boolean DEFAULT false,  -- Admin can pin posts
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Simple indexes
CREATE INDEX idx_community_posts_author ON community_posts(author_id);
CREATE INDEX idx_community_posts_created_at ON community_posts(created_at DESC);
CREATE INDEX idx_community_posts_beat_id ON community_posts(beat_id) WHERE beat_id IS NOT NULL;
```

---

### 3. ❌ WRONG: RLS Function Name

**Issue:** Design doc used `has_role(auth.uid(), 'admin'::app_role)` syntax

**Actual Function Signature:**
```sql
has_role(_user_id uuid, _role app_role)
```

**Correct Usage in RLS:**
```sql
CREATE POLICY "Admins can delete any post" ON community_posts FOR DELETE
  USING (
    has_role(auth.uid(), 'admin'::app_role) 
    OR auth.uid() = author_id
  );
```

---

### 4. ❌ WRONG: Storage Bucket Policies

**Issue:** Design doc used `storage.foldername(name)` - this is correct!

**Verified Pattern from Existing Buckets:**
```sql
CREATE POLICY "Users upload to own folder" ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'community-media' 
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
```

**Action:** Keep this pattern ✅

---

### 5. ❌ WRONG: Notification Triggers

**Issue:** Design doc assumed automatic database triggers for notifications

**Actual Pattern:** Manual insertion from application code
```typescript
// After liking a post
await supabase.from("notifications").insert({
  user_id: postAuthorId,
  type: "post_like",
  title: "New like",
  message: `${userName} liked your post`,
  link: `/community/post/${postId}`,
  actor_id: userId,
});
```

**Action:** Remove trigger-based notifications, use manual insertion

---

### 6. ❌ WRONG: Complex Database Functions

**Issue:** Design doc created `get_community_feed()` function with complex joins

**Actual Pattern:** Simple queries + client-side joining
```typescript
// Fetch posts
const { data: posts } = await supabase
  .from("community_posts")
  .select("*")
  .order("created_at", { ascending: false })
  .limit(20);

// Fetch author profiles separately
const authorIds = posts.map(p => p.author_id);
const { data: profiles } = await supabase
  .from("profiles")
  .select("id, name, email")
  .in("id", authorIds);

// Join in memory
const enrichedPosts = posts.map(post => ({
  ...post,
  author: profiles.find(p => p.id === post.author_id)
}));
```

**Action:** Use simple queries, avoid complex database functions unless necessary

---

### 7. ❌ WRONG: Category Enum

**Issue:** Design doc hardcoded 5 categories in CHECK constraint

**Better Approach:** Flexible tags array
```sql
tags text[] DEFAULT '{}'  -- Can be: ["question", "showcase", "tips", "announcement"]
```

**Benefits:**
- Multiple tags per post
- Easy to add new tags without migrations
- More flexible than rigid categories

---

### 8. ⚠️ MISSING: Rate Limiting

**Issue:** No rate limiting exists in current codebase

**Add for Community Feed:**
```sql
CREATE TABLE user_post_rate_limits (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  posts_last_hour int DEFAULT 0,
  last_post_at timestamptz DEFAULT now(),
  comments_last_hour int DEFAULT 0,
  last_comment_at timestamptz DEFAULT now()
);

-- Function to check rate limits
CREATE OR REPLACE FUNCTION check_post_rate_limit(_user_id uuid)
RETURNS boolean AS $$
DECLARE
  v_count int;
BEGIN
  SELECT posts_last_hour INTO v_count
  FROM user_post_rate_limits
  WHERE user_id = _user_id
    AND last_post_at > now() - interval '1 hour';
  
  RETURN COALESCE(v_count, 0) < 10;  -- Max 10 posts per hour
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

### 9. ⚠️ MISSING: Content Sanitization

**Add Sanitization Utility:**
```typescript
// src/lib/sanitize.ts
import DOMPurify from 'dompurify';

export function sanitizePostContent(content: string): string {
  return DOMPurify.sanitize(content, {
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'a'],
    ALLOWED_ATTR: ['href'],
    ALLOWED_URI_REGEXP: /^https?:\/\//,
  });
}

export function extractUrls(content: string): string[] {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return content.match(urlRegex) || [];
}

// Spam detection
export function isLikelySpam(content: string): boolean {
  const urls = extractUrls(content);
  if (urls.length > 3) return true;  // Too many links
  
  const suspiciousPatterns = [
    /\b(buy|cheap|discount|click here|limited time)\b/gi,
    /(.)\1{10,}/,  // Repeated characters
  ];
  
  return suspiciousPatterns.some(pattern => pattern.test(content));
}
```

---

### 10. ✅ CORRECT: Admin Check Pattern

**Design doc approach is correct:**
```typescript
export async function isAdminUser(userId: string): Promise<boolean> {
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("email")
    .eq("id", userId)
    .maybeSingle();
  
  if (profile?.email === "hixlabadmin@gmail.com") return true;
  
  const { data } = await supabaseAdmin.rpc("has_role", { 
    _user_id: userId, 
    _role: "admin" 
  });
  
  return Boolean(data);
}
```

**Usage in Server Functions:**
```typescript
export const deletePostFn = createServerFn()
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const { isAdminUser } = await import("./community.server");
    
    // Check if user is author or admin
    const { data: post } = await supabaseAdmin
      .from("community_posts")
      .select("author_id")
      .eq("id", data.postId)
      .single();
    
    const isAuthor = post.author_id === context.userId;
    const isAdmin = await isAdminUser(context.userId);
    
    if (!isAuthor && !isAdmin) {
      throw new Error("Forbidden: You can only delete your own posts");
    }
    
    await supabaseAdmin
      .from("community_posts")
      .delete()
      .eq("id", data.postId);
  });
```

---

## Revised Implementation Strategy

### Phase 1: Database Foundation (Week 1)
1. Create simplified `community_posts` table
2. Create `community_post_likes` table
3. Create `community_post_comments` table
4. Add RLS policies (simple, follow existing patterns)
5. Create `community-media` storage bucket
6. Test with SQL scripts before migration

### Phase 2: Core Backend (Week 1-2)
1. Create server functions in `src/lib/community.server.ts`
2. Create client functions in `src/lib/community.functions.ts`
3. Add rate limiting checks
4. Add content sanitization utilities
5. Extend notification system for feed events

### Phase 3: UI Components (Week 2-3)
1. Create `PostCard.tsx` (copy `BeatCard.tsx` pattern)
2. Create `CreatePostForm.tsx` (use existing form patterns)
3. Create `CommentSection.tsx`
4. Create `MediaUploader.tsx` (use existing upload utilities)
5. Test realtime updates

### Phase 4: Routing & Integration (Week 3-4)
1. Create `/community/index.tsx` route
2. Create `/community/post/$id.tsx` route
3. Add "Community" link to Navbar
4. Extend NotificationsPanel for feed notifications
5. Add admin moderation tab in `/admin/`

### Phase 5: Testing & Polish (Week 4-5)
1. Test all CRUD operations
2. Test RLS policies with different users
3. Test rate limiting
4. Test realtime subscriptions
5. Performance optimization
6. Mobile responsive testing

---

## Security Checklist

- [ ] RLS policies prevent unauthorized access
- [ ] Admin-only actions checked server-side
- [ ] Content sanitized before storage
- [ ] Rate limiting enforced
- [ ] File uploads validated (type, size)
- [ ] SQL injection protection (Supabase handles this)
- [ ] XSS prevention (sanitization + React escaping)
- [ ] CSRF tokens (Supabase handles auth endpoints)

---

## Files to Create

### Database
- `supabase/migrations/YYYYMMDDHHMMSS_create_community_feed.sql`

### Backend
- `src/lib/community.server.ts` - Server-side logic
- `src/lib/community.functions.ts` - Client-callable functions
- `src/lib/sanitize.ts` - Content sanitization
- `src/lib/rate-limit.ts` - Rate limiting checks

### Components
- `src/components/community/PostCard.tsx`
- `src/components/community/CreatePostForm.tsx`
- `src/components/community/CommentSection.tsx`
- `src/components/community/CommentItem.tsx`
- `src/components/community/MediaUploader.tsx`
- `src/components/community/PostActions.tsx`

### Routes
- `src/routes/community/index.tsx` - Feed page
- `src/routes/community/post.$id.tsx` - Post detail

### Hooks
- `src/lib/useCommunityFeed.ts` - Feed data fetching
- `src/lib/usePostLike.ts` - Like/unlike logic
- `src/lib/usePostComments.ts` - Comment management

---

## Next Steps

1. Review this audit document
2. Update design.md with corrections
3. Create Phase 1 migration script
4. Test migration in development
5. Begin Phase 2 implementation
