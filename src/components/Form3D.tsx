"use client";

import { useEffect, useRef } from "react";
import { FORMS, scoreForm, type FormName, type Line } from "@/lib/forms";
import { METRICS, type Metric } from "@/lib/stats";

const SHADES = 7;
const REST = 0.32;

interface Props {
  geometry: () => Line[];
  /** Rebuilds the form when it changes. */
  id: string;
  /** Empty for a decorative form. */
  label?: string;
  /** Waves travel through the form, for work in progress. */
  ripple?: boolean;
  speed?: number;
  className?: string;
}

/** Draws line geometry in 3D on a canvas. It turns slowly, can be dragged, and stops when off screen. */
function Form3D({ geometry, id, label = "", ripple = false, speed = 0.22, className = "" }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const build = useRef(geometry);
  useEffect(() => {
    build.current = geometry;
  });

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const lines = build.current();
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let visible = false;
    let last = 0;
    let age = still.matches ? 9 : 0;
    let spin = 0.6;
    let tilt = REST;
    let velocity = 0;
    let drag: { x: number; y: number } | null = null;

    const draw = () => {
      const size = canvas.clientWidth;
      const scale = Math.min(devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * scale)) canvas.width = canvas.height = Math.round(size * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const grow = 1 - Math.pow(1 - Math.min(age / 1.6, 1), 4);
      const paths = Array.from({ length: SHADES }, () => new Path2D());
      const [cosT, sinT] = [Math.cos(tilt), Math.sin(tilt)];
      for (const line of lines) {
        let px = 0, py = 0;
        for (let i = 0; i < line.length; i++) {
          const [x0, y0, z0] = line[i];
          // It unwinds and fills out as it appears.
          const turn = spin + y0 * 1.6 * (1 - grow);
          const wide = grow * (ripple ? 1 + 0.16 * Math.sin(y0 * 5 - age * 4) : 1);
          const [c, s] = [Math.cos(turn), Math.sin(turn)];
          const x = (x0 * c - z0 * s) * wide;
          const zr = (x0 * s + z0 * c) * wide;
          const y = y0 * cosT - zr * sinT;
          const z = y0 * sinT + zr * cosT;
          const zoom = (3.6 / (3.6 + z)) * size * 0.4;
          const sx = size / 2 + x * zoom;
          const sy = size / 2 + y * zoom;
          if (i) {
            const path = paths[Math.max(0, Math.min(SHADES - 1, Math.floor(((1 - z) / 2) * SHADES)))];
            path.moveTo(px, py);
            path.lineTo(sx, sy);
          }
          px = sx;
          py = sy;
        }
      }
      ctx.strokeStyle = "#17352b";
      paths.forEach((path, i) => {
        const near = i / (SHADES - 1);
        ctx.globalAlpha = 0.09 + 0.6 * near * near;
        ctx.lineWidth = 0.6 + 0.5 * near;
        ctx.stroke(path);
      });
    };

    const tick = (time: number) => {
      const dt = Math.min((time - (last || time)) / 1000, 0.05);
      last = time;
      age += dt;
      if (!drag) {
        if (!still.matches) spin += dt * speed;
        spin += velocity * dt;
        velocity *= Math.exp(-2.5 * dt);
        tilt += (REST - tilt) * (1 - Math.exp(-1.5 * dt));
      }
      draw();
      const moving = !still.matches || drag || Math.abs(velocity) > 0.01 || Math.abs(tilt - REST) > 0.005;
      frame = visible && moving ? requestAnimationFrame(tick) : 0;
    };
    const wake = () => {
      if (frame || !visible) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    };

    const down = (e: PointerEvent) => {
      drag = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
      wake();
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) * 0.01;
      spin -= dx;
      velocity = -dx * 30;
      tilt = Math.max(-0.9, Math.min(1.2, tilt - (e.clientY - drag.y) * 0.008));
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => {
      drag = null;
    };
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      wake();
    });
    const resizer = new ResizeObserver(draw);
    watcher.observe(canvas);
    resizer.observe(canvas);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    still.addEventListener("change", wake);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      resizer.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      still.removeEventListener("change", wake);
    };
  }, [id, ripple, speed]);

  return (
    <canvas
      ref={ref}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={`block aspect-square cursor-grab touch-pan-y active:cursor-grabbing ${className}`}
    />
  );
}

export const Shape = ({ name, ...rest }: { name: FormName } & Pick<Props, "ripple" | "speed" | "className">) => <Form3D id={name} geometry={FORMS[name]} {...rest} />;

/** A form whose outline is the scores, so a better result is visibly fuller. Unscored metrics are left out. */
export function ScoreForm({ scores, className }: { scores: Partial<Record<Metric, number | null>>; className?: string }) {
  const values = (Object.keys(METRICS) as Metric[]).map((k) => scores[k]).filter((v): v is number => typeof v === "number");
  const measured = values.length > 1;
  return <Form3D id={values.join()} geometry={() => scoreForm(measured ? values : [60, 60])} label={measured ? "3D form shaped by these scores" : ""} className={className} />;
}
