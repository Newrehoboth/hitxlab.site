-- Check producer info for user cf9f1634-5440-497d-a46d-d9d4afc930a8
-- This producer has beats but no profile

-- First, check what's in producer_profiles
SELECT * FROM producer_profiles WHERE user_id = 'cf9f1634-5440-497d-a46d-d9d4afc930a8';

-- Check their beats to see what producer info exists
SELECT id, title, producer_id, created_at FROM beats WHERE producer_id = 'cf9f1634-5440-497d-a46d-d9d4afc930a8' LIMIT 5;

-- Check if there's a producer_name stored anywhere else
SELECT * FROM auth.users WHERE id = 'cf9f1634-5440-497d-a46d-d9d4afc930a8';

-- If no profile exists, create one with proper name
-- INSERT INTO producer_profiles (user_id, producer_name, bio, verified)
-- VALUES (
--   'cf9f1634-5440-497d-a46d-d9d4afc930a8',
--   'Rexxie',  -- Change this to the actual producer name
--   'Music Producer',
--   false
-- )
-- ON CONFLICT (user_id) DO UPDATE 
-- SET producer_name = EXCLUDED.producer_name;
