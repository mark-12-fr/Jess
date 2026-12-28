"use client";

import { useState } from "react";

export function TrendChart({ points }: { points: { label: string; value: number }[] }) {
  const [active, setActive] = useState<number | null>(null);
  const W = 640, H = 200, left = 30, right = 30, top = 18, bottom = 12;
  const x = (i: number) => left + (points.length === 1 ? (W - left - right) / 2 : (i * (W - left - right)) / (points.length - 1));
  const y = (v: number) => top + (1 - v / 100) * (H - top - bottom);
  const shown = active ?? points.length - 1;

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Overall score by completed session" onMouseLeave={() => setActive(null)}>
        {[0, 25, 50, 75, 100].map((v) => (
          <g key={v}>
            <line x1={left} x2={W - right} y1={y(v)} y2={y(v)} stroke="#dde4e0" />
            <text x={left - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#5f6c66">
              {v}
            </text>
          </g>
        ))}
        <polyline className="trace" pathLength={1} points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} fill="none" stroke="#17352b" strokeWidth="2" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={x(i)} cy={y(p.value)} r={i === shown ? 6 : 4} fill="#17352b" stroke="#fff" strokeWidth="2" />
            <rect x={x(i) - 14} y={0} width={28} height={H} fill="transparent" onMouseEnter={() => setActive(i)} onClick={() => setActive(i)} />
          </g>
        ))}
        <text x={x(shown)} y={y(points[shown].value) - 10} textAnchor="middle" fontSize="12" fontWeight="600" fill="#17352b">
          {points[shown].value}
        </text>
      </svg>
      <figcaption className="text-center text-xs text-neutral-500">{points[shown].label}</figcaption>
    </figure>
  );
}
