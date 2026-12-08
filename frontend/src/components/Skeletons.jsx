import React from 'react';

export function SkeletonCard() {
  return (
    <div className="saas-card p-3 space-y-3">
      <div className="h-44 rounded-lg skeleton-shimmer" />
      <div className="space-y-2 px-1 pb-1">
        <div className="h-4 w-3/4 rounded skeleton-shimmer" />
        <div className="h-3 w-1/2 rounded skeleton-shimmer" />
        <div className="h-3 w-2/3 rounded skeleton-shimmer" />
        <div className="pt-2">
          <div className="h-9 w-full rounded-lg skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 4, columns = 'grid sm:grid-cols-2 lg:grid-cols-4 gap-5' }) {
  return (
    <div className={columns}>
      {Array.from({ length: count }).map((_, idx) => (
        <SkeletonCard key={idx} />
      ))}
    </div>
  );
}

export function SkeletonKPIs({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="saas-card p-5 space-y-2">
          <div className="h-7 w-16 rounded skeleton-shimmer" />
          <div className="h-3 w-28 rounded skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonDetailPanel() {
  return (
    <div className="saas-card p-6 sm:p-8 grid md:grid-cols-2 gap-8">
      <div className="h-72 rounded-xl skeleton-shimmer" />
      <div className="space-y-4">
        <div className="h-5 w-32 rounded-full skeleton-shimmer" />
        <div className="h-8 w-3/4 rounded skeleton-shimmer" />
        <div className="h-4 w-full rounded skeleton-shimmer" />
        <div className="h-4 w-5/6 rounded skeleton-shimmer" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="h-14 rounded-lg skeleton-shimmer" />
          <div className="h-14 rounded-lg skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
