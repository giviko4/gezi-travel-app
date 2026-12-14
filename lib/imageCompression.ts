export const compressImage = (input: File | string, maxWidth: number = 1600, maxHeight: number = 1200, quality: number = 0.7): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    let url: string;
    
    if (input instanceof File) {
      url = URL.createObjectURL(input);
    } else {
      url = input;
    }

    img.src = url;
    img.onload = () => {
      // Clean up the URL if it was created from a File
      if (input instanceof File) {
        URL.revokeObjectURL(url);
      }

      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      // Scale down if larger than max dimensions
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(typeof input === 'string' ? input : ''); 
        return;
      }

      // Draw and compress
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve(dataUrl);
    };
    img.onerror = () => {
      if (input instanceof File) URL.revokeObjectURL(url);
      resolve(typeof input === 'string' ? input : '');
    };
  });
};
