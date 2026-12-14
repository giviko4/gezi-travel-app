import React, { useCallback } from 'react';

/**
 * useCircularReveal
 * A hook that handles the circular reveal animation using the View Transitions API.
 * Starting from the click coordinates, it animates a circular expansion covering the screen.
 */
export const useCircularReveal = () => {
    const startReveal = useCallback((
        updateState: () => void,
        event?: React.MouseEvent | React.TouchEvent | { clientX: number, clientY: number },
        isDarkMode?: boolean
    ) => {
        if (!event || !(document as any).startViewTransition) {
            updateState();
            return;
        }

        let x: number, y: number;
        
        if ('touches' in event) {
            const touch = (event as React.TouchEvent).touches[0];
            x = touch.clientX;
            y = touch.clientY;
        } else if ('clientX' in event) {
            x = (event as React.MouseEvent).clientX;
            y = (event as React.MouseEvent).clientY;
        } else {
            updateState();
            return;
        }

        const transition = (document as any).startViewTransition(() => {
            updateState();
        });

        transition.ready.then(() => {
            const endRadius = Math.hypot(
                Math.max(x, window.innerWidth - x),
                Math.max(y, window.innerHeight - y)
            );

            document.documentElement.animate(
                {
                    clipPath: [
                        `circle(0px at ${x}px ${y}px)`,
                        `circle(${endRadius}px at ${x}px ${y}px)`,
                    ],
                },
                {
                    duration: 750,
                    easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
                    pseudoElement: '::view-transition-new(root)',
                }
            );
        });
    }, []);

    return { startReveal };
};
