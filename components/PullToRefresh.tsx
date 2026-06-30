
import React, { useState, useEffect, useRef } from 'react';
import { motion, useScroll, useSpring, useTransform, AnimatePresence } from 'motion/react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children }) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const isPullingRef = useRef(false);
  const startYRef = useRef(0);

  const PULL_THRESHOLD = 80;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (containerRef.current?.scrollTop === 0) {
      isPullingRef.current = true;
      startYRef.current = e.touches[0].pageY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isPullingRef.current || isRefreshing) return;

    const currentY = e.touches[0].pageY;
    const diff = currentY - startYRef.current;

    if (diff > 0 && containerRef.current?.scrollTop === 0) {
      // Exponential dampening for pull distance
      const dampenedDiff = Math.pow(diff, 0.85);
      setPullDistance(dampenedDiff);
      
      // Prevent default to stop page scroll when pulling
      if (diff > 10) {
        if (e.cancelable) e.preventDefault();
      }
    } else {
      isPullingRef.current = false;
      setPullDistance(0);
    }
  };

  const handleTouchEnd = async () => {
    if (!isPullingRef.current) return;
    isPullingRef.current = false;

    if (pullDistance > PULL_THRESHOLD) {
      setIsRefreshing(true);
      setPullDistance(PULL_THRESHOLD);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
  };

  const dotVariants = {
    animate: {
      y: [0, -10, 0],
      transition: {
        duration: 0.6,
        repeat: Infinity,
        ease: "easeInOut"
      }
    }
  };

  return (
    <div 
      ref={containerRef}
      className="h-full w-full overflow-y-auto overflow-x-hidden relative"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div 
        className="absolute top-0 left-0 w-full flex items-center justify-center pointer-events-none z-50 overflow-hidden"
        style={{ 
          height: `${Math.max(pullDistance, isRefreshing ? PULL_THRESHOLD : 0)}px`,
          opacity: Math.min(pullDistance / PULL_THRESHOLD, 1),
          backgroundColor: '#0A0A0A' // App background color as requested
        }}
      >
        <div className="flex gap-2 items-center justify-center">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              variants={dotVariants}
              animate={isRefreshing || pullDistance > 30 ? "animate" : "initial"}
              transition={{
                ...dotVariants.animate.transition,
                delay: i * 0.15
              }}
              className="w-2.5 h-2.5 bg-white rounded-full shadow-[0_0_10px_rgba(255,255,255,0.3)]"
            />
          ))}
        </div>
      </div>

      <motion.div
        style={{ 
          y: isRefreshing ? PULL_THRESHOLD : pullDistance
        }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className="h-full w-full"
      >
        {children}
      </motion.div>
    </div>
  );
};
