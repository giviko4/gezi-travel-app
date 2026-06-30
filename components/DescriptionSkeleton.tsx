import React from 'react';

export const DescriptionSkeleton = () => (
    <div className="space-y-3 animate-pulse">
        <div className="h-3 w-full bg-white/10 rounded"></div>
        <div className="h-3 w-[95%] bg-white/10 rounded"></div>
        <div className="h-3 w-[85%] bg-white/10 rounded"></div>
        <div className="h-3 w-[90%] bg-white/10 rounded"></div>
        <div className="h-3 w-[45%] bg-white/10 rounded"></div>
    </div>
);
