import React, { useState, useEffect, useRef } from 'react';

/**
 * A performance-optimized Image component that:
 * 1. Uses Intersection Observer to only mount the <img> when near viewport.
 * 2. Uses native loading="lazy" for browser-level optimization.
 * 3. Shows a pulsed placeholder while the image is loading.
 * 4. Fades in the image smoothly once ready.
 */
import { motion, AnimatePresence } from 'motion/react';

interface LazyImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
    src: string;
    alt: string;
    className?: string;
    placeholderClassName?: string;
    imageStyle?: any;
    imageProps?: any;
}

const LazyImage: React.FC<LazyImageProps> = ({
    src,
    alt,
    className = "",
    placeholderClassName = "",
    imageStyle = {},
    imageProps = {},
    ...props
}) => {
    const [isLoaded, setIsLoaded] = useState(false);
    const [isInView, setIsInView] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!window.IntersectionObserver) {
            setIsInView(true);
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setIsInView(true);
                    observer.disconnect();
                }
            },
            { rootMargin: '200px' }
        );

        if (containerRef.current) observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    return (
        <div 
            ref={containerRef}
            className={`relative overflow-hidden flex items-center justify-center ${className}`}
            {...props}
        >
            <AnimatePresence>
                {!isLoaded && (
                    <motion.div 
                        initial={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.5 }}
                        className={`absolute inset-0 bg-zinc-100 dark:bg-zinc-800 animate-pulse z-10 ${placeholderClassName}`} 
                    />
                )}
            </AnimatePresence>
            
            {isInView && (
                <motion.img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    onLoad={() => setIsLoaded(true)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: isLoaded ? 1 : 0 }}
                    transition={{ duration: 0.7, ease: "easeOut" }}
                    style={imageStyle}
                    className={`w-full h-full object-cover ${isLoaded ? 'opacity-100' : 'opacity-0'}`}
                    {...imageProps}
                />
            )}
        </div>
    );
};

export default LazyImage;
