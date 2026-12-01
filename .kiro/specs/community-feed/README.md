# Community Feed Feature - Specification

## 📖 Overview

This directory contains the complete specification for the Hitxlab Community Feed feature. The spec has been thoroughly audited against the existing codebase and corrected for accurate implementation.

---

## 📂 Documentation Files

### Core Specification Documents

1. **`requirements.md`** - Detailed Requirements
   - 12 comprehensive requirements with EARS patterns
   - Refined acceptance criteria for all features
   - User stories and testable conditions
   - **Status:** ✅ Complete & Refined

2. **`design.md`** - Technical Design
   - System architecture and data flow
   - Database schema and RLS policies
   - Component architecture
   - API design and state management
   - **Status:** ⚠️ Outdated (use AUDIT-FINDINGS for corrections)

3. **`tasks.md`** - Implementation Tasks
   - 70 actionable tasks across 10 groups
   - Complexity estimates and dependencies
   - 5-phase timeline (6-10 weeks)
   - **Status:** ✅ Complete

### Implementation Guides

4. **`AUDIT-FINDINGS.md`** - Corrections & Security ⭐ **START HERE**
   - Critical corrections to design document
   - Security vulnerabilities identified and fixed
   - Pattern mismatches corrected
   - Database schema simplified
   - **Status:** ✅ Ready for Implementation

5. **`IMPLEMENTATION-PLAN.md`** - Step-by-Step Guide ⭐ **FOLLOW THIS**
   - 7 phases with detailed instructions
   - File-by-file breakdown
   - Testing checklists
   - Deployment procedures
   - Troubleshooting guide
   - **Status:** ✅ Ready to Execute

6. **`.config.kiro`** - Spec Metadata
   - Spec ID and workflow type
   - Version tracking
   - **Status:** ✅ Active

---

## 🎯 Current Status

### ✅ COMPLETED
- [x] Requirements gathering and refinement
- [x] Initial design document
- [x] Task breakdown
- [x] Comprehensive codebase audit
- [x] Security vulnerability assessment
- [x] Design corrections
- [x] Phase 1 database migration created
- [x] Implementation guide written

### 🎯 READY TO START
- [ ] Phase 1: Apply database migration
- [ ] Phase 2: Backend implementation
- [ ] Phase 3: UI components
- [ ] Phase 4: Routing & navigation
- [ ] Phase 5: Notifications integration
- [ ] Phase 6: Admin moderation
- [ ] Phase 7: Testing & deployment

---

## 🚀 Quick Start

### For Developers Starting Implementation

1. **Read the audit findings first:**
   ```bash
   open .kiro/specs/community-feed/AUDIT-FINDINGS.md
   ```

2. **Follow the implementation plan:**
   ```bash
   open .kiro/specs/community-feed/IMPLEMENTATION-PLAN.md
   ```

3. **Apply Phase 1 migration:**
   ```bash
   cd /path/to/beat-boutique-hq
   supabase db push
   ```

4. **Begin Phase 2 (Backend):**
   - Create `src/lib/sanitize.ts`
   - Create `src/lib/community.server.ts`
   - Create `src/lib/community.functions.ts`
   - Create data fetching hooks

---

## 📋 Key Corrections from Audit

### ❌ Design Doc Errors (Now Fixed)

| Original Design | Correction | Reason |
|----------------|------------|---------|
| TanStack Query hooks | Direct Supabase + useState | Hitxlab doesn't use React Query |
| Complex `get_community_feed()` function | Simple queries + client joins | Matches existing patterns |
| Rigid 5-category enum | Flexible tags array | More extensible |
| Automatic notification triggers | Manual insertion | Existing pattern |
| `title` field for posts | Just `content` field | Simpler, more flexible |
| Complex `link_metadata` JSONB | Optional `beat_id` reference | Start simple, add later |

### ✅ What We Got Right

- RLS policy patterns
- Storage bucket configuration
- Admin role checking
- Rate limiting approach
- Comment nesting validation
- File upload folder structure

---

## 🔒 Security Features

### Implemented in Phase 1 Migration
- ✅ Row Level Security (RLS) on all tables
- ✅ Rate limiting (10 posts/hour, 50 comments/hour)
- ✅ Proper CASCADE deletes
- ✅ Foreign key constraints
- ✅ File size limits (10MB)
- ✅ MIME type restrictions

### To Implement in Phase 2
- 🔄 Content sanitization (DOMPurify)
- 🔄 Spam detection
- 🔄 URL validation
- 🔄 XSS prevention

### Admin Controls (Phase 6)
- 🔄 Delete any post/comment
- 🔄 Pin posts
- 🔄 Ban users (future)
- 🔄 Review reports (future)

---

## 🏗️ Architecture Summary

### Database (Phase 1)
```
community_posts
├── author_id → auth.users
├── content (1-5000 chars)
├── media_urls (array)
├── beat_id → beats (optional)
├── tags (array)
└── timestamps

community_post_likes
├── post_id → community_posts
├── user_id → auth.users
└── UNIQUE(post_id, user_id)

community_post_comments
├── post_id → community_posts
├── author_id → auth.users
├── parent_comment_id → self (max 1 level)
└── content (1-2000 chars)

user_post_rate_limits
└── Tracks posts/comments/likes per hour
```

### Storage
```
community-media/
  {user_id}/
    {uuid}-{filename}.{ext}
```

### Routes (Phase 4)
```
/community              # Feed page
/community/post/:id     # Post detail
/admin/community        # Admin moderation
```

---

## 📊 Estimated Timeline

| Phase | Duration | Files to Create |
|-------|----------|-----------------|
| **Phase 1:** Database | 1 day | 1 migration file |
| **Phase 2:** Backend | 3-4 days | 4 files |
| **Phase 3:** UI Components | 5-7 days | 10+ files |
| **Phase 4:** Routing | 2 days | 3 files |
| **Phase 5:** Notifications | 2 days | Updates to existing |
| **Phase 6:** Admin | 2-3 days | 2-3 files |
| **Phase 7:** Testing | 3-5 days | Test files + QA |
| **Total** | **3-4 weeks** | **~30 files** |

---

## 🎓 Learning Resources

### Understanding Existing Patterns
- `src/components/BeatCard.tsx` - Card layout reference
- `src/lib/engagement.ts` - Like/notification hooks
- `src/lib/payouts.server.ts` - Server function pattern
- `src/integrations/supabase/auth-middleware.ts` - Auth middleware
- `src/lib/storage-upload.ts` - File upload utilities

### Supabase Concepts
- [Row Level Security](https://supabase.com/docs/guides/auth/row-level-security)
- [Storage Buckets](https://supabase.com/docs/guides/storage)
- [Realtime Subscriptions](https://supabase.com/docs/guides/realtime)

### TanStack Start
- [Server Functions](https://tanstack.com/router/latest/docs/framework/react/start/server-functions)
- [File-Based Routing](https://tanstack.com/router/latest/docs/framework/react/start/file-based-routing)

---

## 🐛 Known Limitations (MVP)

The initial implementation will NOT include:
- Post editing (delete and recreate instead)
- Comment editing (delete only)
- Image compression/optimization
- Video transcoding
- Rich text formatting
- @mentions
- Hashtag search
- Trending/popular algorithm
- Post bookmarking
- Advanced moderation queue

These can be added in future iterations.

---

## ✅ Definition of Done

### Phase 1 (Database)
- [ ] Migration applied successfully
- [ ] All tables created
- [ ] RLS policies active
- [ ] Storage bucket configured
- [ ] Rate limit functions work

### MVP Complete
- [ ] Create post with media ✅
- [ ] Like/unlike posts ✅
- [ ] Comment and reply ✅
- [ ] Realtime updates ✅
- [ ] Notifications work ✅
- [ ] Admin moderation ✅
- [ ] Mobile responsive ✅
- [ ] Security audit passed ✅
- [ ] No breaking changes to existing features ✅

---

## 📞 Support

### Questions About Implementation
Refer to:
1. `IMPLEMENTATION-PLAN.md` - Detailed instructions
2. `AUDIT-FINDINGS.md` - Why certain decisions were made
3. Existing codebase - `src/components/BeatCard.tsx` and similar

### Reporting Issues
If you encounter problems during implementation:
1. Check troubleshooting section in `IMPLEMENTATION-PLAN.md`
2. Verify migration applied correctly
3. Test RLS policies with debug queries
4. Check Supabase logs for database errors

---

## 🎯 Success Metrics

### Week 1 After Launch
- 50+ posts created
- 100+ comments
- 500+ likes
- 0 critical security issues

### Month 1
- 500+ posts
- 1000+ comments
- 20+ daily active users
- <1% spam rate
- <5% reported content

---

## 📝 Change Log

| Date | Change | Author |
|------|--------|--------|
| 2026-12-01 | Initial spec created | Kiro AI |
| 2026-12-01 | Requirements refined | Kiro AI |
| 2026-12-01 | Design document created | Kiro AI |
| 2026-12-01 | Tasks breakdown completed | Kiro AI |
| 2026-12-01 | **Audit completed, corrections made** | Kiro AI |
| 2026-12-01 | Phase 1 migration created | Kiro AI |

---

## 🚦 Current Stage

```
[Specification] → [Audit ✅] → [Phase 1 Ready 🎯] → Implementation → Testing → Launch
```

**You are here:** Ready to begin Phase 1 implementation

**Next milestone:** Database migration applied and verified

---

## 📧 Maintainer

This specification is maintained as part of the Hitxlab platform development.

For questions or clarifications about the spec, refer to the audit findings and implementation plan documents.
