-- Check producer data for producedbyrexxie@gmail.com

-- 1. Find the user in auth.users
SELECT 
    id,
    email,
    raw_user_meta_data->>'role' as role
FROM auth.users
WHERE email = 'producedbyrexxie@gmail.com';

-- 2. Check their producer profile
SELECT 
    user_id,
    producer_name,
    bio,
    avatar_url,
    logo_url,
    verified,
    created_at
FROM producer_profiles
WHERE user_id IN (
    SELECT id FROM auth.users WHERE email = 'producedbyrexxie@gmail.com'
);

-- 3. Check their beats
SELECT 
    id,
    title,
    producer_id,
    published,
    cover_url,
    audio_url,
    created_at
FROM beats
WHERE producer_id IN (
    SELECT id FROM auth.users WHERE email = 'producedbyrexxie@gmail.com'
)
ORDER BY created_at DESC
LIMIT 10;

-- 4. Check followers count
SELECT COUNT(*) as followers_count
FROM producer_followers
WHERE producer_id IN (
    SELECT id FROM auth.users WHERE email = 'producedbyrexxie@gmail.com'
);

-- 5. Check following count
SELECT COUNT(*) as following_count
FROM producer_followers
WHERE follower_id IN (
    SELECT id FROM auth.users WHERE email = 'producedbyrexxie@gmail.com'
);

-- 6. If role is not 'producer', update it
UPDATE auth.users
SET raw_user_meta_data = jsonb_set(
    COALESCE(raw_user_meta_data, '{}'::jsonb),
    '{role}',
    '"producer"'
)
WHERE email = 'producedbyrexxie@gmail.com'
AND (raw_user_meta_data->>'role' IS NULL OR raw_user_meta_data->>'role' != 'producer');

-- 7. Verify the update
SELECT 
    email,
    raw_user_meta_data->>'role' as role,
    created_at
FROM auth.users
WHERE email = 'producedbyrexxie@gmail.com';
