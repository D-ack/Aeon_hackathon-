"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** Single-series score line (0–100) with crosshair + tooltip. Hidden in Low-data mode (caller shows a text fallback). */
export function ScoreLine({ points }: { points: { label: string; score: number; title: string }[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 640, H = 220, P = { l: 34, r: 14, t: 14, b: 26 };
  const iw = W - P.l - P.r, ih = H - P.t - P.b;
  const x = (i: number) => P.l + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => P.t + ih - (v / 100) * ih;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.score)}`).join(" ");
  const area = `${path} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  const h = hover != null ? points[hover] : null;

  return (
    <div className="heavy relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none"
        role="img"
        aria-label={`Score history: ${points.map((p) => `${p.label} ${Math.round(p.score)}%`).join(", ")}`}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * W;
          let best = 0;
          points.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; });
          setHover(best);
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id="scoreFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--primary)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--primary)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((g) => (
          <g key={g}>
            <line x1={P.l} x2={W - P.r} y1={y(g)} y2={y(g)} stroke="var(--border)" strokeDasharray={g === 0 ? undefined : "3 4"} />
            <text x={P.l - 8} y={y(g) + 4} textAnchor="end" fontSize="11" fill="var(--muted-foreground)">{g}</text>
          </g>
        ))}
        <line x1={P.l} x2={W - P.r} y1={y(50)} y2={y(50)} stroke="var(--color-rose-300, #fda4af)" strokeWidth="1" strokeDasharray="2 3" />
        <path d={area} fill="url(#scoreFill)" />
        <path d={path} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {hover != null && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={y(0)} stroke="var(--muted-foreground)" strokeOpacity="0.4" />}
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.score)} r={hover === i ? 6 : 4} fill="var(--card)" stroke="var(--primary)" strokeWidth="2.5" />
        ))}
        {points.length > 1 && [0, points.length - 1].map((i) => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i ? "end" : "start"} fontSize="11" fill="var(--muted-foreground)">{points[i].label}</text>
        ))}
      </svg>
      {h && hover != null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-xl border bg-popover px-3 py-2 text-xs shadow-lg"
          style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(h.score) / H) * 100}%`, marginTop: -10 }}
        >
          <p className="font-bold tabular-nums">{Math.round(h.score)}%</p>
          <p className="max-w-48 truncate text-muted-foreground">{h.title}</p>
          <p className="text-muted-foreground">{h.label}</p>
        </div>
      )}
    </div>
  );
}

/** Tiny trend line for a topic's history (heavy → hidden in Low-data). */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const W = 80, H = 24;
  const x = (i: number) => (i / (values.length - 1)) * (W - 4) + 2;
  const y = (v: number) => H - 2 - (v / 100) * (H - 4);
  const up = values[values.length - 1] >= values[0];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("heavy h-6 w-20", className)} aria-label={`Trend: ${values.join(", ")}`}>
      <path d={values.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join(" ")} fill="none" stroke={up ? "var(--primary)" : "#e11d48"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="2.5" fill={up ? "var(--primary)" : "#e11d48"} />
    </svg>
  );
}
