import React from 'react';

const ReviewItemSkeleton = () => (
  <div className="bg-white/5 border border-white/10 rounded-xl p-4 animate-pulse">
    <div className="flex items-center gap-3 mb-4">
      <div className="w-10 h-10 rounded-full bg-white/10"></div>
      <div className="space-y-2">
        <div className="w-28 h-3 bg-white/10 rounded"></div>
        <div className="w-16 h-2.5 bg-white/5 rounded"></div>
      </div>
    </div>
    <div className="space-y-2">
      <div className="w-full h-3 bg-white/10 rounded"></div>
      <div className="w-[92%] h-3 bg-white/10 rounded"></div>
      <div className="w-[40%] h-3 bg-white/10 rounded"></div>
    </div>
  </div>
);

export const ReviewsSkeleton = () => (
  <div className="space-y-4">
    <ReviewItemSkeleton />
    <ReviewItemSkeleton />
  </div>
);
