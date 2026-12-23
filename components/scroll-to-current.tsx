"use client";

import { useEffect, useRef } from "react";

/** Horizontal scroller that brings its aria-current item into view if it's cut off. */
export function ScrollToCurrent({ current, className, children }: { current: number; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const box = ref.current;
    const item = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !item) return;
    const b = box.getBoundingClientRect();
    const i = item.getBoundingClientRect();
    if (i.left < b.left || i.right > b.right) box.scrollLeft += i.left - b.left - (b.width - i.width) / 2;
  }, [current]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
