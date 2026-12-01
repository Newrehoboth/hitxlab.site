-- Function to get trending tags from community posts
CREATE OR REPLACE FUNCTION get_trending_tags(limit_count INT DEFAULT 10)
RETURNS TABLE (
  tag TEXT,
  count BIGINT
) 
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT 
    t.tag::TEXT,
    COUNT(*)::BIGINT as count
  FROM community_posts p
  CROSS JOIN LATERAL unnest(p.tags) as t(tag)
  WHERE p.created_at > NOW() - INTERVAL '7 days'
    AND p.tags IS NOT NULL
    AND array_length(p.tags, 1) > 0
  GROUP BY t.tag
  ORDER BY count DESC, t.tag ASC
  LIMIT limit_count;
$$;
