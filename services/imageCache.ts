import { supabase } from '../supabase';

/**
 * In-memory cache for Supabase Storage public URLs.
 * 
 * `getPublicUrl` is a client-side URL builder (no network request),
 * but regenerating it on every render can cause React to see a new
 * string reference, potentially triggering image re-downloads because
 * the browser treats a new `src` prop as a new resource.
 * 
 * This cache ensures the same stable URL string is returned for each
 * file path, enabling effective browser-level image caching.
 */
const urlCache = new Map<string, string>();

export function getCachedPublicUrl(bucket: string, filePath: string): string {
    const key = `${bucket}:${filePath}`;
    
    const cached = urlCache.get(key);
    if (cached) return cached;
    
    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
    urlCache.set(key, data.publicUrl);
    return data.publicUrl;
}

/**
 * Clear cached URLs (useful if bucket configuration changes).
 */
export function clearImageCache(): void {
    urlCache.clear();
}
