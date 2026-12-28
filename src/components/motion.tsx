"use client";

import { useEffect, useRef, useState } from "react";

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up to the value once it appears, and from the old value when it changes. */
export function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const origin = from.current;
    const length = calm() ? 0 : 1100;
    const tick = (time: number) => {
      const p = length ? Math.min(Math.max(time - start, 0) / length, 1) : 1;
      from.current = Math.round(origin + (value - origin) * (1 - Math.pow(1 - p, 4)));
      setShown(from.current);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </>
  );
}

/** Leans its content toward the mouse in 3D. Touch and reduced motion get a flat card. */
export function Tilt({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || calm()) return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    // Wide cards need a smaller angle for the same amount of visible lean.
    const reach = Math.min(1, 420 / box.width) * 7;
    ref.current!.style.transform = `rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * reach).toFixed(2)}deg) translateZ(6px)`;
  };
  return (
    <div className={`perspective-[1100px] ${className}`} onPointerMove={move} onPointerLeave={() => (ref.current!.style.transform = "")}>
      <div ref={ref} className="tilt h-full">
        {children}
      </div>
    </div>
  );
}
