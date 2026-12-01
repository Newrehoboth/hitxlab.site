/**
 * Content Sanitization Utilities
 * Prevents XSS attacks and spam in user-generated content
 */

/**
 * Sanitizes post content to prevent XSS attacks
 * Note: React escapes by default, but this provides extra protection
 */
export function sanitizePostContent(content: string): string {
  // Remove any HTML tags
  let sanitized = content.replace(/<[^>]*>/g, '');
  
  // Remove script-like patterns
  sanitized = sanitized.replace(/javascript:/gi, '');
  sanitized = sanitized.replace(/on\w+\s*=/gi, '');
  
  // Normalize whitespace
  sanitized = sanitized.trim();
  
  return sanitized;
}

/**
 * Extracts URLs from content
 */
export function extractUrls(content: string): string[] {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return content.match(urlRegex) || [];
}

/**
 * Checks if content is likely spam
 */
export function isLikelySpam(content: string): boolean {
  // Too many links
  const urls = extractUrls(content);
  if (urls.length > 3) return true;
  
  // Repeated characters (e.g., "aaaaaaaaaaaa")
  if (/(.)\1{10,}/.test(content)) return true;
  
  // Common spam patterns
  const spamPatterns = [
    /\b(buy now|click here|limited time|act now)\b/gi,
    /\b(earn money|make money|work from home)\b/gi,
    /\b(free money|cash prize|winner)\b/gi,
  ];
  
  return spamPatterns.some(pattern => pattern.test(content));
}

/**
 * Validates post content length
 */
export function validatePostContent(content: string): { valid: boolean; error?: string } {
  if (!content || content.trim().length === 0) {
    return { valid: false, error: 'Post content cannot be empty' };
  }
  
  if (content.length < 1) {
    return { valid: false, error: 'Post content is too short' };
  }
  
  if (content.length > 5000) {
    return { valid: false, error: 'Post content is too long (max 5000 characters)' };
  }
  
  return { valid: true };
}

/**
 * Validates comment content length
 */
export function validateCommentContent(content: string): { valid: boolean; error?: string } {
  if (!content || content.trim().length === 0) {
    return { valid: false, error: 'Comment cannot be empty' };
  }
  
  if (content.length > 2000) {
    return { valid: false, error: 'Comment is too long (max 2000 characters)' };
  }
  
  return { valid: true };
}

/**
 * Validates file upload
 */
export function validateMediaFile(file: File): { valid: boolean; error?: string } {
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'video/mp4',
    'video/quicktime'
  ];
  
  if (file.size > maxSize) {
    return { valid: false, error: 'File is too large (max 10MB)' };
  }
  
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type. Only images and videos are allowed' };
  }
  
  return { valid: true };
}
