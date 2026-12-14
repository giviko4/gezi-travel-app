/**
 * Utility functions for client-side image validation and resizing
 * to prevent massive egress and storage bloat from high-res uploads.
 */

export interface ValidationResult {
    valid: boolean;
    sizeMB: number;
    file: File | Blob;
    warning?: string;
}

export const MAX_IMAGE_SIZE_MB = 1;
export const MAX_IMAGE_WIDTH = 1200;

/**
 * Validates if an image exceeds the maximum size limit.
 * Does NOT block the upload, just returns a warning string if it's too large.
 */
export function validateImageSize(file: File | Blob): { valid: boolean; sizeMB: number; warning?: string } {
    const sizeMB = file.size / (1024 * 1024);
    if (sizeMB > MAX_IMAGE_SIZE_MB) {
        return { 
            valid: false, 
            sizeMB, 
            warning: `Image is ${sizeMB.toFixed(2)}MB. We will attempt to compress it to under ${MAX_IMAGE_SIZE_MB}MB.` 
        };
    }
    return { valid: true, sizeMB };
}

/**
 * Resizes an image using the Canvas API if its width exceeds `maxWidth`.
 * Maintains aspect ratio and compresses to WebP or JPEG.
 */
export function resizeImage(file: File | Blob, maxWidth: number = MAX_IMAGE_WIDTH): Promise<Blob> {
    return new Promise((resolve, reject) => {
        // If it's remarkably small, skip resizing to avoid quality loss
        if (file.size < 300 * 1024) {
             return resolve(file);
        }

        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);

            let width = img.width;
            let height = img.height;

            // Only resize if width exceeds max
            if (width > maxWidth) {
                const ratio = maxWidth / width;
                width = maxWidth;
                height = height * ratio;
            } else if (file.size < MAX_IMAGE_SIZE_MB * 1024 * 1024) {
                 // Fast path: under max width and under max size -> return original
                 return resolve(file);
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;

            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return reject(new Error("Failed to get canvas context"));
            }

            ctx.drawImage(img, 0, 0, width, height);

            // Compress to JPEG with 0.8 quality
            canvas.toBlob(
                (blob) => {
                    if (blob) {
                        resolve(blob);
                    } else {
                        reject(new Error("Canvas to Blob conversion failed"));
                    }
                },
                'image/jpeg',
                0.8
            );
        };

        img.onerror = (err) => {
            URL.revokeObjectURL(objectUrl);
            reject(err);
        };

        img.src = objectUrl;
    });
}

/**
 * Compresses an image to a lightweight Base64 Data URL (e.g. for avatar storage fallback)
 */
export function compressToDataUrl(file: File | Blob, maxSizeBytes: number = 20 * 1024): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target?.result as string;
            img.onload = () => {
                const canvas = document.createElement("canvas");
                let width = img.width;
                let height = img.height;

                const maxDimension = 160;
                if (width > maxDimension || height > maxDimension) {
                    if (width > height) {
                        height = Math.round((height * maxDimension) / width);
                        width = maxDimension;
                    } else {
                        width = Math.round((width * maxDimension) / height);
                        height = maxDimension;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    return resolve(img.src);
                }
                ctx.drawImage(img, 0, 0, width, height);

                let quality = 0.8;
                let dataUrl = "";
                const attempt = () => {
                    dataUrl = canvas.toDataURL("image/jpeg", quality);
                    const approxSize = dataUrl.length * 0.75;
                    if (approxSize > maxSizeBytes && quality > 0.2) {
                        quality -= 0.1;
                        attempt();
                    } else {
                        resolve(dataUrl);
                    }
                };
                attempt();
            };
            img.onerror = () => resolve(event.target?.result as string);
        };
        reader.onerror = (err) => reject(err);
    });
}

/**
 * Compresses an image file/blob to a JPEG Blob with max dimension & quality.
 */
export function compressToBlob(
    file: File | Blob,
    maxDimension: number = MAX_IMAGE_WIDTH,
    quality: number = 0.78
): Promise<Blob> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);

        img.onload = () => {
            URL.revokeObjectURL(objectUrl);

            let width = img.width;
            let height = img.height;

            if (width > maxDimension || height > maxDimension) {
                if (width > height) {
                    height = Math.round((height * maxDimension) / width);
                    width = maxDimension;
                } else {
                    width = Math.round((width * maxDimension) / height);
                    height = maxDimension;
                }
            }

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
                return resolve(file);
            }
            ctx.drawImage(img, 0, 0, width, height);

            canvas.toBlob(
                (blob) => {
                    if (blob) resolve(blob);
                    else resolve(file);
                },
                'image/jpeg',
                quality
            );
        };

        img.onerror = (err) => {
            URL.revokeObjectURL(objectUrl);
            reject(err);
        };

        img.src = objectUrl;
    });
}

/**
 * Compresses an image and uploads it to Supabase Storage ('images' bucket)
 * with a 1-year Cache-Control header to minimize Supabase Egress.
 * Gracefully falls back to a compact Base64 Data URL only if Storage buckets fail.
 */
export async function uploadImageToStorage(
    file: File | Blob,
    folder: string = 'listings',
    ownerId?: string,
    maxDimension: number = 1200,
    quality: number = 0.78
): Promise<string> {
    const compressedBlob = await compressToBlob(file, maxDimension, quality).catch(() => file);

    try {
        const { supabase } = await import('../supabase');
        const candidateBuckets = ['images', 'public', 'avatars'];
        const safeOwner = (ownerId || 'anon').replace(/[^a-zA-Z0-9_-]/g, '');
        const randomId = Math.random().toString(36).substring(2, 10);
        const filePath = `${folder}/${safeOwner}-${Date.now()}-${randomId}.jpg`;

        for (const bucket of candidateBuckets) {
            try {
                const { error: uploadError } = await supabase.storage
                    .from(bucket)
                    .upload(filePath, compressedBlob, {
                        cacheControl: '31536000',
                        contentType: 'image/jpeg',
                        upsert: false
                    });

                if (!uploadError) {
                    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
                    if (data?.publicUrl) {
                        return data.publicUrl;
                    }
                }
            } catch {
                // Try next bucket
            }
        }
    } catch (e) {
        console.warn('Storage upload failed, falling back to compact Data URL:', e);
    }

    // Fallback: compact compressed Data URL so user flow never breaks
    return await compressToDataUrl(compressedBlob, 90 * 1024);
}

/**
 * Uploads an avatar image safely by compressing first and trying Supabase Storage buckets,
 * and seamlessly falling back to a compact Base64 Data URL if storage buckets are unavailable.
 */
export async function uploadAvatarSafely(file: File, userId: string): Promise<string> {
    // Generate compact fallback data URL first (max 20kB)
    let fallbackDataUrl = '';
    try {
        fallbackDataUrl = await compressToDataUrl(file, 20 * 1024);
    } catch {
        // Ignore fallback generation error
    }

    try {
        const { supabase } = await import('../supabase');
        const compressedAvatar = await compressToBlob(file, 400, 0.8).catch(() => file);
        const candidateBuckets = ['images', 'avatars', 'public'];
        const fileExt = 'jpg';
        const fileName = `${userId}-${Date.now()}.${fileExt}`;
        const filePath = `avatars/${fileName}`;

        for (const bucket of candidateBuckets) {
            try {
                const { error: uploadError } = await supabase.storage
                    .from(bucket)
                    .upload(filePath, compressedAvatar, {
                        cacheControl: '31536000',
                        contentType: 'image/jpeg',
                        upsert: true
                    });

                if (!uploadError) {
                    const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
                    if (data?.publicUrl) {
                        return data.publicUrl;
                    }
                }
            } catch {
                // Try next bucket
            }
        }
    } catch (e) {
        console.warn('Storage upload attempt error, using base64 fallback:', e);
    }

    if (fallbackDataUrl) {
        return fallbackDataUrl;
    }

    throw new Error('Failed to process avatar image');
}

/**
 * The primary function to call before uploading an image.
 * Validates and automatically resizes it.
 */
export async function processImageForUpload(file: File | Blob): Promise<Blob> {
    const { valid, warning } = validateImageSize(file);
    
    if (!valid && warning) {
        console.warn(warning);
    }

    try {
        const compressedBlob = await resizeImage(file);
        return compressedBlob;
    } catch (error) {
        console.error("Image compression failed, falling back to original", error);
        return file;
    }
}
