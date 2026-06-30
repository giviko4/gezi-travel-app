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
 * The primary function to call before uploading an image.
 * Validates, natively alerts the user if it's huge, and automatically resizes it.
 * 
 * @returns The resized image Blob, or the original File if resizing wasn't completely necessary.
 */
export async function processImageForUpload(file: File | Blob): Promise<Blob> {
    const { valid, warning } = validateImageSize(file);
    
    // In a real app we might want to feed this warning to a tost instead of alert,
    // but a console warn + alert ensures it isn't missed for now.
    if (!valid && warning) {
        console.warn(warning);
        alert(`Warning: ${warning}`);
    }

    try {
        const compressedBlob = await resizeImage(file);
        console.log(`Original: ${(file.size / 1024 / 1024).toFixed(2)}MB, Compressed: ${(compressedBlob.size / 1024 / 1024).toFixed(2)}MB`);
        return compressedBlob;
    } catch (error) {
        console.error("Image compression failed, falling back to original", error);
        return file;
    }
}
