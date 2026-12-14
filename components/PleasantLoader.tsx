
import React from 'react';
import { motion } from 'motion/react';

const PleasantLoader: React.FC = () => {
  const dotVariants = {
    animate: {
      y: [0, -12, 0],
      transition: {
        duration: 0.8,
        repeat: Infinity,
        ease: "easeInOut"
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[10000] bg-[#0A0A0A] flex items-center justify-center">
      <div className="flex gap-3">
        <motion.div
          variants={dotVariants}
          animate="animate"
          className="w-3 h-3 bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,0.4)]"
        />
        <motion.div
          variants={dotVariants}
          animate="animate"
          transition={{
            ...dotVariants.animate.transition,
            delay: 0.2
          }}
          className="w-3 h-3 bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,0.4)]"
        />
        <motion.div
          variants={dotVariants}
          animate="animate"
          transition={{
            ...dotVariants.animate.transition,
            delay: 0.4
          }}
          className="w-3 h-3 bg-white rounded-full shadow-[0_0_15px_rgba(255,255,255,0.4)]"
        />
      </div>
    </div>
  );
};

export default PleasantLoader;
