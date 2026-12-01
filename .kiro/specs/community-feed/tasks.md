# Community Feed Feature - Implementation Tasks

## Overview

This document breaks down the Community Feed feature implementation into actionable tasks organized by functional area. Each task includes clear acceptance criteria, dependencies, and complexity estimates.

---

## 1. Database Setup & Migrations

### Task 1.1: Create community_posts table
**Complexity:** Medium  
**Dependencies:** None  
**Requirements:** REQ-1, REQ-2, REQ-10

**Description:**
Create the `community_posts` table with all necessary columns, constraints, indexes, and triggers.

**Acceptance Criteria:**
- [ ] Table created with all columns (id, user_id, content, category, image_urls, link_url, link_metadata, is_edited, is_deleted, deleted_at, created_at, updated_at)
- [ ] Content length constraint (1-5000 chars) enforced
- [ ] Category CHECK constraint with 5 valid values enforced
- [ ] Foreign key to auth.users with CASCADE delete
- [ ] Indexes created on user_id, category, created_at, is_deleted
- [ ] Full-text search index on content column
- [ ] Trigger for updating updated_at timestamp
- [ ] Migration file created and tested

---

### Task 1.2: Create community_comments table
**Complexity:** Medium  
**Dependencies:** Task 1.1  
**Requirements:** REQ-4

**Description:**
Create the `community_comments` table with nested reply support (max 1 level) and appropriate constraints.

**Acceptance Criteria:**
- [ ] Table created with all columns (id, post_id, user_id, parent_comment_id, content, is_deleted, deleted_at, created_at, updated_at)
- [ ] Content length constraint (1-2000 chars) enforced
- [ ] Foreign keys to community_posts, auth.users, and self-reference for parent_comment_id
- [ ] Indexes created on post_id, user_id, parent_comment_id, created_at
- [ ] Database function `check_comment_nesting_level()` created
- [ ] Trigger enforces max 1 level nesting (replies cannot have replies)
- [ ] Migration file created and tested

---

### Task 1.3: Create community_post_likes table
**Complexity:** Small  
**Dependencies:** Task 1.1  
**Requirements:** REQ-5

**Description:**
Create the `community_post_likes` table to track user likes with duplicate prevention.

**Acceptance Criteria:**
- [ ] Table created with columns (id, post_id, user_id, created_at)
- [ ] UNIQUE constraint on (post_id, user_id) prevents duplicate likes
- [ ] Foreign keys to community_posts and auth.users with CASCADE delete
- [ ] Indexes created on post_id and user_id
- [ ] Migration file created and tested

---

### Task 1.4: Create community_reports table
**Complexity:** Small  
**Dependencies:** Task 1.1, Task 1.2  
**Requirements:** REQ-7

**Description:**
Create the `community_reports` table for admin moderation tracking.

**Acceptance Criteria:**
- [ ] Table created with all columns (id, reporter_id, post_id, comment_id, reason, description, status, reviewed_by, reviewed_at, created_at)
- [ ] CHECK constraint ensures either post_id OR comment_id is set (not both)
- [ ] Status enum constraint (pending, reviewed, resolved, dismissed)
- [ ] Foreign keys to auth.users, community_posts, community_comments
- [ ] Indexes created on status, post_id, comment_id
- [ ] Migration file created and tested

---

### Task 1.5: Configure Supabase Storage bucket
**Complexity:** Small  
**Dependencies:** None  
**Requirements:** REQ-2

**Description:**
Create and configure the `community-post-images` storage bucket with appropriate policies.

**Acceptance Criteria:**
- [ ] Bucket `community-post-images` created with public access
- [ ] Storage policy allows anyone to view images (SELECT)
- [ ] Storage policy allows authenticated users to upload to their own folder (INSERT)
- [ ] Storage policy allows users to delete only their own images (DELETE)
- [ ] Folder structure uses user_id as folder name
- [ ] Configuration tested with sample upload/delete operations

---

### Task 1.6: Implement RLS policies for community_posts
**Complexity:** Medium  
**Dependencies:** Task 1.1  
**Requirements:** REQ-1, REQ-2, REQ-7, REQ-10

**Description:**
Create Row Level Security policies for the community_posts table.

**Acceptance Criteria:**
- [ ] RLS enabled on community_posts table
- [ ] Policy: Public can view non-deleted posts (SELECT)
- [ ] Policy: Authenticated users can create posts (INSERT)
- [ ] Policy: Users can update/soft-delete own posts (UPDATE)
- [ ] Policy: Admins can view all posts including deleted (SELECT)
- [ ] Policy: Admins can delete any post (UPDATE)
- [ ] All policies tested with different user roles

---

### Task 1.7: Implement RLS policies for community_comments
**Complexity:** Medium  
**Dependencies:** Task 1.2  
**Requirements:** REQ-4, REQ-7, REQ-10

**Description:**
Create Row Level Security policies for the community_comments table.

**Acceptance Criteria:**
- [ ] RLS enabled on community_comments table
- [ ] Policy: Public can view non-deleted comments (SELECT)
- [ ] Policy: Authenticated users can create comments (INSERT)
- [ ] Policy: Users can soft-delete own comments (UPDATE)
- [ ] Policy: Admins can delete any comment (UPDATE)
- [ ] All policies tested with different user roles

---

### Task 1.8: Implement RLS policies for community_post_likes
**Complexity:** Small  
**Dependencies:** Task 1.3  
**Requirements:** REQ-5

**Description:**
Create Row Level Security policies for the community_post_likes table.

**Acceptance Criteria:**
- [ ] RLS enabled on community_post_likes table
- [ ] Policy: Everyone can view likes (SELECT)
- [ ] Policy: Authenticated users can create likes (INSERT)
- [ ] Policy: Users can delete own likes (DELETE)
- [ ] All policies tested

---

### Task 1.9: Create database function for feed queries
**Complexity:** Large  
**Dependencies:** Task 1.1, Task 1.3  
**Requirements:** REQ-1, REQ-3, REQ-8, REQ-12

**Description:**
Create the `get_community_feed()` database function that returns posts with aggregated data (like counts, comment counts, user like status).

**Acceptance Criteria:**
- [ ] Function accepts parameters: user_id, category, search, sort, limit, offset
- [ ] Returns posts with author profile data joined
- [ ] Calculates like_count using aggregation
- [ ] Calculates comment_count using aggregation
- [ ] Returns user_has_liked boolean for current user
- [ ] Implements category filtering when provided
- [ ] Implements search filtering on content and author name
- [ ] Implements sorting by latest (created_at DESC) or popular (like_count DESC)
- [ ] Function marked as SECURITY DEFINER
- [ ] Performance tested with 1000+ posts

---

### Task 1.10: Create database function for comment queries
**Complexity:** Medium  
**Dependencies:** Task 1.2  
**Requirements:** REQ-4

**Description:**
Create the `get_post_comments()` function that returns comments with replies and author data.

**Acceptance Criteria:**
- [ ] Function accepts post_id and user_id parameters
- [ ] Returns comments with author profile data joined
- [ ] Returns parent_comment_id for identifying replies
- [ ] Calculates reply_count for each comment
- [ ] Returns is_author boolean for current user
- [ ] Orders by parent_comment_id NULLS FIRST, then created_at ASC
- [ ] Function marked as SECURITY DEFINER
- [ ] Tested with nested comment structures

---

## 2. Backend/API Implementation

### Task 2.1: Create notification trigger for post likes
**Complexity:** Medium  
**Dependencies:** Task 1.3  
**Requirements:** REQ-9

**Description:**
Create database trigger and function to send notifications when a post is liked.

**Acceptance Criteria:**
- [ ] Function `notify_on_post_like()` created
- [ ] Skips notification if user likes their own post
- [ ] Inserts notification into notifications table
- [ ] Notification includes actor_id, type='like', title, message, link to post
- [ ] Trigger fires AFTER INSERT on community_post_likes
- [ ] Tested with like operations

---

### Task 2.2: Create notification trigger for comments
**Complexity:** Medium  
**Dependencies:** Task 1.2  
**Requirements:** REQ-9

**Description:**
Create database trigger and function to send notifications for comments and replies.

**Acceptance Criteria:**
- [ ] Function `notify_on_comment()` created
- [ ] Notifies post author when someone comments (not on own post)
- [ ] Notifies comment author when someone replies (not on own comment)
- [ ] Differentiates between comment and reply notifications
- [ ] Notification type='comment' for post comments, type='reply' for comment replies
- [ ] Includes link to specific post
- [ ] Trigger fires AFTER INSERT on community_comments
- [ ] Tested with both comment and reply scenarios

---

### Task 2.3: Create image upload utility function
**Complexity:** Medium  
**Dependencies:** Task 1.5  
**Requirements:** REQ-2

**Description:**
Create a utility function to handle image uploads to Supabase Storage with validation.

**Acceptance Criteria:**
- [ ] Function `uploadPostImages(files: File[], userId: string)` created
- [ ] Validates file types (jpg, jpeg, png, gif, webp only)
- [ ] Validates file size (max 5MB per image)
- [ ] Validates max 5 images total
- [ ] Generates unique filenames using UUID
- [ ] Uploads to user's folder: `{userId}/{uuid}.{ext}`
- [ ] Returns array of public URLs
- [ ] Handles upload errors gracefully
- [ ] Shows progress for large uploads

---

### Task 2.4: Create link metadata fetcher
**Complexity:** Medium  
**Dependencies:** None  
**Requirements:** REQ-2

**Description:**
Create a function to fetch and parse metadata from URLs for link previews.

**Acceptance Criteria:**
- [ ] Function `fetchLinkMetadata(url: string)` created
- [ ] Fetches HTML from provided URL
- [ ] Parses Open Graph tags (og:title, og:description, og:image)
- [ ] Falls back to meta tags and title element
- [ ] Extracts domain from URL
- [ ] Returns typed LinkMetadata object
- [ ] Handles timeouts (5 second max)
- [ ] Handles invalid/unreachable URLs gracefully
- [ ] Sanitizes extracted data

---

### Task 2.5: Create Supabase client helper functions
**Complexity:** Medium  
**Dependencies:** Task 1.9, Task 1.10  
**Requirements:** REQ-1, REQ-2, REQ-4, REQ-5, REQ-10

**Description:**
Create TypeScript helper functions that wrap Supabase queries for the community feed.

**Acceptance Criteria:**
- [ ] `fetchCommunityPosts()` - calls get_community_feed function
- [ ] `fetchPostById()` - retrieves single post with aggregated data
- [ ] `fetchPostComments()` - calls get_post_comments function
- [ ] `createPost()` - inserts new post
- [ ] `updatePost()` - updates existing post
- [ ] `deletePost()` - soft deletes post (sets is_deleted=true)
- [ ] `createComment()` - inserts new comment
- [ ] `deleteComment()` - soft deletes comment
- [ ] `togglePostLike()` - inserts or deletes like record
- [ ] All functions have proper TypeScript types
- [ ] Error handling implemented for all functions

---

## 3. Core UI Components

### Task 3.1: Create PostCard component
**Complexity:** Large  
**Dependencies:** None  
**Requirements:** REQ-1, REQ-3, REQ-5

**Description:**
Create the main PostCard component that displays a single post with all its content and metadata.

**Acceptance Criteria:**
- [ ] Component accepts CommunityPost prop
- [ ] Displays author avatar, name, username (clickable to profile)
- [ ] Displays category badge with appropriate styling
- [ ] Displays formatted timestamp (relative time: "2 hours ago")
- [ ] Shows "edited" indicator if is_edited is true
- [ ] Displays post content with proper text formatting
- [ ] Renders image gallery for image_urls (max 5)
- [ ] Renders link preview card if link_metadata exists
- [ ] Shows like count and comment count
- [ ] Responsive design (mobile and desktop)
- [ ] Uses existing Hitxlab design system styles

---

### Task 3.2: Create PostHeader subcomponent
**Complexity:** Small  
**Dependencies:** Task 3.1  
**Requirements:** REQ-1, REQ-6

**Description:**
Create the PostHeader subcomponent showing author info, timestamp, category, and actions.

**Acceptance Criteria:**
- [ ] Displays author avatar (with fallback)
- [ ] Displays author name and username
- [ ] Links to author profile page
- [ ] Shows category badge
- [ ] Shows formatted timestamp
- [ ] Shows "edited" badge if applicable
- [ ] Shows dropdown menu with edit/delete actions (if author or admin)
- [ ] Uses Radix UI DropdownMenu component
- [ ] Responsive layout

---

### Task 3.3: Create PostContent subcomponent
**Complexity:** Medium  
**Dependencies:** Task 3.1  
**Requirements:** REQ-1, REQ-2

**Description:**
Create the PostContent subcomponent for rendering post text, images, and link previews.

**Acceptance Criteria:**
- [ ] Renders post content text with proper whitespace handling
- [ ] Renders image gallery with lazy loading
- [ ] Image gallery supports 1-5 images with responsive grid layout
- [ ] Images are clickable to view full size (lightbox)
- [ ] Renders link preview card with title, description, image, domain
- [ ] Link preview is clickable
- [ ] Content supports line breaks and basic formatting
- [ ] Long content has "read more" expansion (>500 chars)

---

### Task 3.4: Create PostActions subcomponent
**Complexity:** Medium  
**Dependencies:** Task 3.1  
**Requirements:** REQ-5, REQ-4

**Description:**
Create the PostActions subcomponent with like, comment, and share buttons.

**Acceptance Criteria:**
- [ ] Like button displays count and filled/unfilled heart icon
- [ ] Like button shows active state if user has liked
- [ ] Comment button displays count
- [ ] Comment button toggles comment section visibility
- [ ] Share button opens native share or copies link
- [ ] All buttons have hover states and animations
- [ ] Like count updates optimistically
- [ ] Touch-friendly button sizes (min 44x44px)

---

### Task 3.5: Create ImageGallery component
**Complexity:** Medium  
**Dependencies:** Task 3.3  
**Requirements:** REQ-2, REQ-12

**Description:**
Create a responsive image gallery component with lazy loading and lightbox.

**Acceptance Criteria:**
- [ ] Accepts array of image URLs
- [ ] Responsive grid layout: 1 image (full width), 2 images (2 col), 3+ images (grid)
- [ ] Implements lazy loading using Intersection Observer
- [ ] Shows loading skeleton while images load
- [ ] Opens lightbox on image click
- [ ] Lightbox supports navigation between images
- [ ] Lightbox has close button and keyboard support (ESC)
- [ ] Images have alt text

---

### Task 3.6: Create LinkPreview component
**Complexity:** Small  
**Dependencies:** Task 3.3  
**Requirements:** REQ-2

**Description:**
Create a component to display rich link previews with metadata.

**Acceptance Criteria:**
- [ ] Accepts LinkMetadata prop (title, description, image, domain)
- [ ] Displays preview card with image, title, description, domain
- [ ] Card is clickable and opens URL in new tab
- [ ] Shows fallback if image fails to load
- [ ] Shows domain/URL if title is missing
- [ ] Responsive card layout
- [ ] Matches existing design system styling

---

### Task 3.7: Create CategoryBadge component
**Complexity:** Small  
**Dependencies:** None  
**Requirements:** REQ-3

**Description:**
Create a component to display category badges with appropriate styling.

**Acceptance Criteria:**
- [ ] Accepts category prop (one of 5 valid categories)
- [ ] Returns styled badge with category-specific colors
- [ ] "Announcements" has distinctive styling (e.g., gold/important color)
- [ ] "Questions" has question-related color
- [ ] "Beat Showcase" has showcase-related color
- [ ] "Tips & Knowledge" has education-related color
- [ ] "General Discussion" has neutral color
- [ ] Uses existing Badge component from design system

---

### Task 3.8: Create CreatePostForm component
**Complexity:** Large  
**Dependencies:** Task 2.3, Task 2.4  
**Requirements:** REQ-2, REQ-10

**Description:**
Create a form component for creating and editing posts with validation.

**Acceptance Criteria:**
- [ ] Uses React Hook Form with Zod validation
- [ ] Textarea for content (1-5000 chars) with character counter
- [ ] Dropdown for category selection (5 options)
- [ ] "Announcements" category only visible to admins
- [ ] Image upload field with preview (max 5 images, 5MB each)
- [ ] Link input field with URL validation
- [ ] Shows link preview when valid URL entered
- [ ] Displays validation errors inline
- [ ] Submit button disabled during upload/submission
- [ ] Shows loading state during submission
- [ ] Clears form on successful submission
- [ ] Supports edit mode with pre-filled data

---

### Task 3.9: Create ImageUploadField component
**Complexity:** Medium  
**Dependencies:** Task 3.8  
**Requirements:** REQ-2

**Description:**
Create a reusable image upload field with drag-and-drop and preview.

**Acceptance Criteria:**
- [ ] Drag-and-drop zone for image files
- [ ] Click to open file picker
- [ ] Validates file type (image/* only)
- [ ] Validates file size (max 5MB per image)
- [ ] Validates max 5 images total
- [ ] Shows thumbnail previews of selected images
- [ ] Remove button for each preview
- [ ] Shows file size under each preview
- [ ] Displays error messages for invalid files
- [ ] Accessible file input

---

### Task 3.10: Create CommentSection component
**Complexity:** Large  
**Dependencies:** Task 2.5  
**Requirements:** REQ-4

**Description:**
Create the comment section component with comment list, replies, and input.

**Acceptance Criteria:**
- [ ] Fetches comments using TanStack Query
- [ ] Displays comments in chronological order (oldest first)
- [ ] Shows comment count header
- [ ] Renders CommentItem components for each comment
- [ ] Shows nested replies indented under parent comments
- [ ] CommentInput at bottom for new comments
- [ ] Loading state while fetching comments
- [ ] Empty state when no comments exist
- [ ] Real-time update when new comment added

---

### Task 3.11: Create CommentItem component
**Complexity:** Medium  
**Dependencies:** Task 3.10  
**Requirements:** REQ-4, REQ-10

**Description:**
Create a component to display a single comment with author info and actions.

**Acceptance Criteria:**
- [ ] Displays author avatar, name, timestamp
- [ ] Links to author profile
- [ ] Displays comment text content
- [ ] Shows reply button
- [ ] Shows delete button if user is comment author or admin
- [ ] Shows reply count if replies exist
- [ ] Renders nested replies (max 1 level)
- [ ] Reply button opens inline reply input
- [ ] Responsive layout

---

### Task 3.12: Create CommentInput component
**Complexity:** Medium  
**Dependencies:** Task 3.10  
**Requirements:** REQ-4

**Description:**
Create a reusable comment/reply input component with validation.

**Acceptance Criteria:**
- [ ] Textarea with 1-2000 character validation
- [ ] Character counter display
- [ ] Submit button
- [ ] Cancel button (for reply mode)
- [ ] Disabled state during submission
- [ ] Uses React Hook Form with Zod validation
- [ ] Clears input on successful submission
- [ ] Shows validation errors
- [ ] Auto-focus on mount (for reply mode)
- [ ] Supports both comment and reply modes

---

### Task 3.13: Create CategoryFilter component
**Complexity:** Small  
**Dependencies:** None  
**Requirements:** REQ-3

**Description:**
Create a filter component to filter posts by category.

**Acceptance Criteria:**
- [ ] Displays tabs or buttons for all 5 categories plus "All"
- [ ] Active category is visually highlighted
- [ ] Clicking a category updates the filter
- [ ] Uses Radix UI Tabs component
- [ ] Responsive layout (scrollable on mobile)
- [ ] Shows post count per category (optional enhancement)

---

### Task 3.14: Create FeedControls component
**Complexity:** Medium  
**Dependencies:** Task 3.13  
**Requirements:** REQ-3, REQ-8

**Description:**
Create a component combining search, sort, and category filter controls.

**Acceptance Criteria:**
- [ ] SearchInput with debounced onChange (500ms delay)
- [ ] Search icon and clear button
- [ ] SortSelect dropdown with "Latest" and "Popular" options
- [ ] CategoryFilter integrated
- [ ] Responsive layout (stacks on mobile)
- [ ] All controls are keyboard accessible

---

### Task 3.15: Create CommunityFeed component
**Complexity:** Medium  
**Dependencies:** Task 3.1  
**Requirements:** REQ-1, REQ-12

**Description:**
Create the main feed container component with infinite scroll.

**Acceptance Criteria:**
- [ ] Renders list of PostCard components
- [ ] Implements infinite scroll using Intersection Observer
- [ ] Shows loading skeletons on initial load
- [ ] Shows loading spinner when loading more posts
- [ ] Empty state when no posts match filters
- [ ] Error state with retry button
- [ ] Smooth scroll behavior
- [ ] Maintains scroll position on navigation back

---

### Task 3.16: Create PostSkeleton component
**Complexity:** Small  
**Dependencies:** Task 3.15  
**Requirements:** REQ-12

**Description:**
Create a loading skeleton component for posts.

**Acceptance Criteria:**
- [ ] Mimics PostCard layout
- [ ] Shows animated skeleton for avatar, text, images
- [ ] Uses shimmer animation effect
- [ ] Accepts count prop to render multiple skeletons
- [ ] Matches PostCard dimensions

---

### Task 3.17: Create EmptyState component
**Complexity:** Small  
**Dependencies:** Task 3.15  
**Requirements:** REQ-1

**Description:**
Create an empty state component for when no posts exist.

**Acceptance Criteria:**
- [ ] Displays friendly icon and message
- [ ] Shows "Create Post" button for authenticated users
- [ ] Different message for empty search results vs no posts
- [ ] Centered layout
- [ ] Matches design system styling

---

## 4. Routing & Navigation

### Task 4.1: Create community feed route
**Complexity:** Small  
**Dependencies:** Task 3.15  
**Requirements:** REQ-1

**Description:**
Create the main community feed page route at `/community`.

**Acceptance Criteria:**
- [ ] File created at `/src/routes/community/index.tsx`
- [ ] Route accessible at `/community` URL
- [ ] Integrates CommunityFeed, FeedControls, CreatePostButton
- [ ] Page has proper title and meta tags
- [ ] Uses existing page layout wrapper
- [ ] Protected route (authenticated users only)

---

### Task 4.2: Create post detail route
**Complexity:** Medium  
**Dependencies:** Task 3.1, Task 3.10  
**Requirements:** REQ-1, REQ-4

**Description:**
Create individual post detail page route at `/community/post/$id`.

**Acceptance Criteria:**
- [ ] File created at `/src/routes/community/post/$id.tsx`
- [ ] Route accessible at `/community/post/{postId}` URL
- [ ] Fetches single post by ID
- [ ] Displays PostCard with full comment section expanded
- [ ] Shows 404 error if post not found
- [ ] Back button to return to feed
- [ ] Shareable URL
- [ ] Proper meta tags for social sharing

---

### Task 4.3: Add community section to producer profile
**Complexity:** Medium  
**Dependencies:** Task 3.15  
**Requirements:** REQ-6

**Description:**
Enhance the existing producer profile page to include a Community Posts section.

**Acceptance Criteria:**
- [ ] Add CommunityPostsSection component to producer profile
- [ ] Section shows posts filtered by profile user_id
- [ ] Posts sorted by newest first
- [ ] Shows post count in section header
- [ ] Reuses existing profile layout and styling
- [ ] Pagination or "View all" link to dedicated page
- [ ] Empty state if user has no posts

---

### Task 4.4: Add community link to navigation
**Complexity:** Small  
**Dependencies:** Task 4.1  
**Requirements:** REQ-1

**Description:**
Add a "Community" navigation link to the main navigation bar.

**Acceptance Criteria:**
- [ ] "Community" link added to main navigation
- [ ] Link routes to `/community`
- [ ] Active state when on community pages
- [ ] Icon included (e.g., Users or MessageCircle)
- [ ] Positioned appropriately in nav order
- [ ] Mobile navigation includes community link

---

### Task 4.5: Add notifications icon to navigation
**Complexity:** Small  
**Dependencies:** None  
**Requirements:** REQ-9

**Description:**
Add a notifications icon with unread count badge to the navigation bar.

**Acceptance Criteria:**
- [ ] Bell icon added to navigation
- [ ] Displays unread count badge when notifications exist
- [ ] Badge shows number (or "9+" if >9)
- [ ] Clicking opens notifications dropdown
- [ ] Badge updates in real-time
- [ ] Icon visible on both desktop and mobile

---

## 5. State Management & Data Fetching

### Task 5.1: Setup TanStack Query for community feed
**Complexity:** Medium  
**Dependencies:** Task 2.5  
**Requirements:** REQ-1, REQ-12

**Description:**
Configure TanStack Query with infinite scroll for the community feed.

**Acceptance Criteria:**
- [ ] useInfiniteQuery hook configured with proper query key
- [ ] Query key includes sort, category, search parameters
- [ ] getNextPageParam implemented for pagination
- [ ] staleTime set to 5 minutes for caching
- [ ] Fetches 20 posts per page
- [ ] Handles loading, error, and empty states
- [ ] Query invalidation on post creation/deletion

---

### Task 5.2: Setup TanStack Query for post details
**Complexity:** Small  
**Dependencies:** Task 2.5  
**Requirements:** REQ-1

**Description:**
Configure TanStack Query for fetching individual post details.

**Acceptance Criteria:**
- [ ] useQuery hook configured with post ID in query key
- [ ] Fetches single post with aggregated data
- [ ] Handles loading and error states
- [ ] Handles 404 when post not found
- [ ] Query invalidation on post edit/delete

---

### Task 5.3: Setup TanStack Query for comments
**Complexity:** Small  
**Dependencies:** Task 2.5  
**Requirements:** REQ-4

**Description:**
Configure TanStack Query for fetching post comments.

**Acceptance Criteria:**
- [ ] useQuery hook configured with post ID in query key
- [ ] Enabled only when post ID is present
- [ ] Fetches comments with replies
- [ ] Query invalidation on comment creation/deletion
- [ ] Handles loading and error states

---

### Task 5.4: Implement optimistic updates for likes
**Complexity:** Medium  
**Dependencies:** Task 2.5, Task 5.1  
**Requirements:** REQ-5, REQ-12

**Description:**
Configure TanStack Query mutations with optimistic UI updates for like/unlike actions.

**Acceptance Criteria:**
- [ ] useMutation configured for togglePostLike
- [ ] onMutate updates cache optimistically (instant UI feedback)
- [ ] Updates like_count and user_has_liked immediately
- [ ] onError rolls back optimistic update
- [ ] onSettled refetches to sync with server
- [ ] Works in both feed and detail views

---

### Task 5.5: Implement create post mutation
**Complexity:** Medium  
**Dependencies:** Task 2.3, Task 2.4, Task 2.5  
**Requirements:** REQ-2

**Description:**
Configure TanStack Query mutation for creating posts with image upload.

**Acceptance Criteria:**
- [ ] useMutation configured for createPost
- [ ] Uploads images to Supabase Storage first
- [ ] Fetches link metadata if link provided
- [ ] Creates post with all data
- [ ] Shows loading state during upload/creation
- [ ] Shows toast notification on success/error
- [ ] Invalidates feed queries on success
- [ ] Handles network errors gracefully

---

### Task 5.6: Implement edit post mutation
**Complexity:** Medium  
**Dependencies:** Task 2.5  
**Requirements:** REQ-10

**Description:**
Configure TanStack Query mutation for editing posts.

**Acceptance Criteria:**
- [ ] useMutation configured for updatePost
- [ ] Updates post content, category, images, link
- [ ] Sets is_edited flag to true
- [ ] Shows loading state during update
- [ ] Shows toast notification on success/error
- [ ] Invalidates relevant queries on success
- [ ] Handles validation errors

---

### Task 5.7: Implement delete post mutation
**Complexity:** Small  
**Dependencies:** Task 2.5  
**Requirements:** REQ-10

**Description:**
Configure TanStack Query mutation for soft-deleting posts.

**Acceptance Criteria:**
- [ ] useMutation configured for deletePost
- [ ] Shows confirmation dialog before deletion
- [ ] Soft deletes post (sets is_deleted=true)
- [ ] Shows toast notification on success/error
- [ ] Removes post from feed immediately
- [ ] Invalidates feed queries

---

### Task 5.8: Implement create comment mutation
**Complexity:** Small  
**Dependencies:** Task 2.5  
**Requirements:** REQ-4

**Description:**
Configure TanStack Query mutation for creating comments and replies.

**Acceptance Criteria:**
- [ ] useMutation configured for createComment
- [ ] Handles both top-level comments and replies
- [ ] Shows loading state during creation
- [ ] Shows toast notification on success/error
- [ ] Invalidates comment queries on success
- [ ] Clears input field on success

---

### Task 5.9: Implement search debouncing
**Complexity:** Small  
**Dependencies:** Task 5.1  
**Requirements:** REQ-8, REQ-12

**Description:**
Implement debounced search input to minimize API calls.

**Acceptance Criteria:**
- [ ] useDebounce hook created or imported
- [ ] Search input debounced by 500ms
- [ ] Query only fires after user stops typing
- [ ] Shows loading indicator during search
- [ ] Cancels previous search if new search starts
- [ ] Empty search shows all posts

---

## 6. Image Upload & Storage

### Task 6.1: Implement image upload with progress
**Complexity:** Medium  
**Dependencies:** Task 2.3  
**Requirements:** REQ-2

**Description:**
Implement image upload functionality with progress tracking.

**Acceptance Criteria:**
- [ ] Uploads images to Supabase Storage
- [ ] Shows progress bar for each image
- [ ] Uploads multiple images in parallel
- [ ] Generates unique filenames
- [ ] Returns public URLs after upload
- [ ] Handles upload failures with retry option
- [ ] Cancellable uploads

---

### Task 6.2: Implement image validation
**Complexity:** Small  
**Dependencies:** Task 3.9  
**Requirements:** REQ-2

**Description:**
Add client-side validation for image uploads.

**Acceptance Criteria:**
- [ ] Validates file type (jpg, jpeg, png, gif, webp only)
- [ ] Validates file size (max 5MB per image)
- [ ] Validates total number of images (max 5)
- [ ] Shows specific error messages for each validation failure
- [ ] Prevents invalid files from being selected
- [ ] Visual feedback for invalid files

---

### Task 6.3: Implement image compression (optional)
**Complexity:** Medium  
**Dependencies:** Task 6.1  
**Requirements:** REQ-2, REQ-12

**Description:**
Add image compression before upload to reduce file sizes and improve performance.

**Acceptance Criteria:**
- [ ] Compresses images client-side before upload
- [ ] Maintains aspect ratio
- [ ] Max dimension 1920px width/height
- [ ] Quality set to 85%
- [ ] Shows compression progress
- [ ] Falls back to original if compression fails

---

### Task 6.4: Implement lazy loading for images
**Complexity:** Small  
**Dependencies:** Task 3.5  
**Requirements:** REQ-12

**Description:**
Implement lazy loading for post images to improve initial page load performance.

**Acceptance Criteria:**
- [ ] Uses Intersection Observer API
- [ ] Images load as they enter viewport
- [ ] Shows blur placeholder while loading
- [ ] Falls back to eager loading if Intersection Observer not supported
- [ ] Root margin set to load slightly before entering viewport
- [ ] Works in image gallery component

---

## 7. Notifications

### Task 7.1: Create NotificationsDropdown component
**Complexity:** Medium  
**Dependencies:** None  
**Requirements:** REQ-9

**Description:**
Create a dropdown component to display user notifications.

**Acceptance Criteria:**
- [ ] Uses Radix UI DropdownMenu
- [ ] Fetches notifications using TanStack Query
- [ ] Displays list of recent notifications (last 20)
- [ ] Each notification shows actor name, action, and time
- [ ] Unread notifications highlighted
- [ ] Clicking notification marks as read and navigates to post
- [ ] "Mark all as read" button
- [ ] Empty state when no notifications
- [ ] Scrollable list for many notifications

---

### Task 7.2: Implement notification fetching
**Complexity:** Small  
**Dependencies:** Task 7.1  
**Requirements:** REQ-9

**Description:**
Setup TanStack Query to fetch user notifications.

**Acceptance Criteria:**
- [ ] useQuery hook for fetching notifications
- [ ] Fetches only current user's notifications
- [ ] Sorted by created_at DESC
- [ ] Includes actor profile data (name, avatar)
- [ ] Filters by community notification types (like, comment, reply)
- [ ] Auto-refetch every 30 seconds (polling)
- [ ] Handles loading and error states

---

### Task 7.3: Implement mark as read functionality
**Complexity:** Small  
**Dependencies:** Task 7.1  
**Requirements:** REQ-9

**Description:**
Implement functionality to mark notifications as read.

**Acceptance Criteria:**
- [ ] useMutation for marking single notification as read
- [ ] useMutation for marking all notifications as read
- [ ] Updates is_read field in database
- [ ] Updates unread count badge
- [ ] Invalidates notification queries
- [ ] Optimistic UI update (instant feedback)

---

### Task 7.4: Implement unread count badge
**Complexity:** Small  
**Dependencies:** Task 7.2  
**Requirements:** REQ-9

**Description:**
Display unread notification count in navigation bar.

**Acceptance Criteria:**
- [ ] Badge shows unread count
- [ ] Displays "9+" if more than 9 unread
- [ ] Updates in real-time when notifications received
- [ ] Hidden when count is 0
- [ ] Animated entrance when new notification arrives
- [ ] Positioned on bell icon

---

## 8. Admin Features

### Task 8.1: Create admin check hook
**Complexity:** Small  
**Dependencies:** None  
**Requirements:** REQ-7

**Description:**
Create a React hook to check if current user is an admin.

**Acceptance Criteria:**
- [ ] Hook `useIsAdmin()` created
- [ ] Queries user_roles table for current user
- [ ] Returns boolean indicating admin status
- [ ] Caches result for session
- [ ] Handles unauthenticated users (returns false)

---

### Task 8.2: Implement admin-only delete actions
**Complexity:** Small  
**Dependencies:** Task 8.1, Task 3.1, Task 3.11  
**Requirements:** REQ-7

**Description:**
Show delete actions to admins on all posts and comments.

**Acceptance Criteria:**
- [ ] Delete button visible to admins on all posts
- [ ] Delete button visible to admins on all comments
- [ ] Confirmation dialog before admin deletion
- [ ] Deleted content hidden from feed immediately
- [ ] Admin actions logged (deleted_by field)
- [ ] Toast notification on successful deletion

---

### Task 8.3: Implement announcement post styling
**Complexity:** Small  
**Dependencies:** Task 3.1  
**Requirements:** REQ-7

**Description:**
Add distinctive visual styling for announcement posts.

**Acceptance Criteria:**
- [ ] Announcement posts have highlighted border or background
- [ ] Different color scheme (e.g., gold or brand color)
- [ ] Announcement icon displayed
- [ ] Stands out visually from regular posts
- [ ] Maintains readability and accessibility
- [ ] Consistent across light/dark themes

---

### Task 8.4: Restrict announcements category to admins
**Complexity:** Small  
**Dependencies:** Task 3.8, Task 8.1  
**Requirements:** REQ-7

**Description:**
Only allow admin users to select "Announcements" category when creating posts.

**Acceptance Criteria:**
- [ ] "Announcements" option hidden from category dropdown for non-admins
- [ ] "Announcements" option visible for admins
- [ ] Server-side validation prevents non-admins from creating announcement posts
- [ ] Error message shown if non-admin attempts to create announcement
- [ ] Check constraint in database enforces this rule

---

## 9. Testing & QA

### Task 9.1: Write unit tests for utility functions
**Complexity:** Medium  
**Dependencies:** Task 2.3, Task 2.4  
**Requirements:** All

**Description:**
Write comprehensive unit tests for utility functions.

**Acceptance Criteria:**
- [ ] Tests for uploadPostImages function
- [ ] Tests for fetchLinkMetadata function
- [ ] Tests for image validation logic
- [ ] Tests for date formatting utilities
- [ ] Tests for text truncation utilities
- [ ] All tests pass with >80% coverage
- [ ] Uses Vitest as test runner

---

### Task 9.2: Write component tests for PostCard
**Complexity:** Medium  
**Dependencies:** Task 3.1  
**Requirements:** REQ-1, REQ-3, REQ-5

**Description:**
Write component tests for PostCard and its subcomponents.

**Acceptance Criteria:**
- [ ] Tests render with valid post data
- [ ] Tests display of author info, category, timestamp
- [ ] Tests image gallery rendering
- [ ] Tests link preview rendering
- [ ] Tests like button interaction
- [ ] Tests comment button interaction
- [ ] Tests edit/delete actions visibility
- [ ] Uses React Testing Library

---

### Task 9.3: Write component tests for CreatePostForm
**Complexity:** Medium  
**Dependencies:** Task 3.8  
**Requirements:** REQ-2

**Description:**
Write component tests for CreatePostForm with validation.

**Acceptance Criteria:**
- [ ] Tests form validation (content length, category required)
- [ ] Tests image upload functionality
- [ ] Tests link URL validation
- [ ] Tests form submission
- [ ] Tests error handling
- [ ] Tests admin-only announcement category
- [ ] Uses React Testing Library and MSW for API mocking

---

### Task 9.4: Write integration tests for comment system
**Complexity:** Large  
**Dependencies:** Task 3.10, Task 3.11, Task 3.12  
**Requirements:** REQ-4

**Description:**
Write integration tests for the complete comment and reply flow.

**Acceptance Criteria:**
- [ ] Tests creating a comment
- [ ] Tests creating a reply
- [ ] Tests nested reply structure (max 1 level)
- [ ] Tests deleting a comment
- [ ] Tests comment author actions visibility
- [ ] Tests admin delete actions
- [ ] Uses React Testing Library and MSW

---

### Task 9.5: Write E2E tests for core user flows
**Complexity:** Large  
**Dependencies:** All feature tasks  
**Requirements:** All

**Description:**
Write end-to-end tests covering main user journeys.

**Acceptance Criteria:**
- [ ] Test: User creates a post with images
- [ ] Test: User likes and unlikes a post
- [ ] Test: User comments on a post
- [ ] Test: User replies to a comment
- [ ] Test: User edits their own post
- [ ] Test: User deletes their own post
- [ ] Test: User filters posts by category
- [ ] Test: User searches for posts
- [ ] Test: Admin deletes any post
- [ ] Uses Playwright for E2E testing

---

### Task 9.6: Perform accessibility audit
**Complexity:** Medium  
**Dependencies:** All UI component tasks  
**Requirements:** REQ-11

**Description:**
Conduct accessibility audit and fix issues.

**Acceptance Criteria:**
- [ ] All interactive elements keyboard accessible
- [ ] Focus indicators visible and clear
- [ ] ARIA labels present where needed
- [ ] Color contrast meets WCAG AA standards
- [ ] Screen reader tested (VoiceOver/NVDA)
- [ ] Forms have proper labels and error announcements
- [ ] Images have alt text
- [ ] Runs axe DevTools with no violations

---

### Task 9.7: Perform responsive design testing
**Complexity:** Small  
**Dependencies:** All UI component tasks  
**Requirements:** REQ-11

**Description:**
Test responsive design across different screen sizes and devices.

**Acceptance Criteria:**
- [ ] Tested on mobile (320px, 375px, 414px widths)
- [ ] Tested on tablet (768px, 1024px widths)
- [ ] Tested on desktop (1280px, 1920px widths)
- [ ] All tap targets minimum 44x44px on mobile
- [ ] No horizontal scroll on any screen size
- [ ] Typography scales appropriately
- [ ] Images responsive and don't break layout

---

### Task 9.8: Performance testing and optimization
**Complexity:** Medium  
**Dependencies:** All feature tasks  
**Requirements:** REQ-12

**Description:**
Conduct performance testing and optimize as needed.

**Acceptance Criteria:**
- [ ] Initial page load <2 seconds on broadband
- [ ] Lighthouse performance score >90
- [ ] Infinite scroll loads smoothly without janking
- [ ] Images lazy load correctly
- [ ] TanStack Query cache working (no redundant requests)
- [ ] Database queries optimized (use EXPLAIN ANALYZE)
- [ ] No memory leaks in React components

---

## 10. Documentation

### Task 10.1: Write API documentation
**Complexity:** Small  
**Dependencies:** Task 2.5  
**Requirements:** All

**Description:**
Document all Supabase helper functions and their usage.

**Acceptance Criteria:**
- [ ] JSDoc comments for all helper functions
- [ ] Parameter types and return types documented
- [ ] Usage examples included
- [ ] Error handling documented
- [ ] Edge cases noted

---

### Task 10.2: Write component documentation
**Complexity:** Small  
**Dependencies:** All UI component tasks  
**Requirements:** All

**Description:**
Document all React components and their props.

**Acceptance Criteria:**
- [ ] JSDoc comments for all component props
- [ ] Usage examples for complex components
- [ ] Prop types documented with TypeScript
- [ ] Accessibility notes included
- [ ] Responsive behavior documented

---

### Task 10.3: Create user guide
**Complexity:** Small  
**Dependencies:** All feature tasks  
**Requirements:** All

**Description:**
Create end-user documentation for the community feed feature.

**Acceptance Criteria:**
- [ ] Guide explains how to create posts
- [ ] Guide explains commenting and replying
- [ ] Guide explains liking posts
- [ ] Guide explains filtering and searching
- [ ] Guide explains notifications
- [ ] Screenshots included
- [ ] Published in help section or wiki

---

### Task 10.4: Create admin guide
**Complexity:** Small  
**Dependencies:** All admin tasks  
**Requirements:** REQ-7

**Description:**
Create documentation for admin moderation features.

**Acceptance Criteria:**
- [ ] Guide explains admin moderation capabilities
- [ ] Guide explains how to delete posts/comments
- [ ] Guide explains how to create announcements
- [ ] Best practices for moderation included
- [ ] Screenshots included

---

## Task Dependencies Summary

**Critical Path:**
1. Database Setup (Tasks 1.1-1.10) → Backend Implementation (Tasks 2.1-2.5) → Core UI Components (Tasks 3.1-3.17) → Integration & Testing

**Parallel Workstreams:**
- **Database Team:** Tasks 1.1-1.10 (can work in parallel after schema design)
- **Backend Team:** Tasks 2.1-2.5 (depends on database completion)
- **Frontend Team:** Tasks 3.1-3.17 (can start UI components early with mock data)
- **Routing Team:** Tasks 4.1-4.5 (can work once core components ready)
- **Testing Team:** Tasks 9.1-9.8 (continuous throughout development)

**Recommended Implementation Order:**
1. **Phase 1 - Foundation** (1-2 weeks): Tasks 1.1-1.10, 2.5
2. **Phase 2 - Core Features** (2-3 weeks): Tasks 2.1-2.4, 3.1-3.9, 5.1-5.3
3. **Phase 3 - Interactions** (1-2 weeks): Tasks 3.10-3.14, 5.4-5.8
4. **Phase 4 - Polish** (1 week): Tasks 4.1-4.5, 6.1-6.4, 7.1-7.4, 8.1-8.4
5. **Phase 5 - Testing & Launch** (1-2 weeks): Tasks 9.1-9.8, 10.1-10.4

**Total Estimated Timeline:** 6-10 weeks depending on team size and parallel execution.

---

## Notes

- All tasks assume existing Hitxlab infrastructure (Supabase, authentication, design system)
- Tasks marked "optional" can be deferred to post-launch if timeline is tight
- Some tasks can be split further if needed for smaller increments
- Complexity estimates: Small (1-2 days), Medium (3-5 days), Large (1-2 weeks)
