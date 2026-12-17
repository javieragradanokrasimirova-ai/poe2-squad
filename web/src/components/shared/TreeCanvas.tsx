import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { TreeData, TreeEdge, TreeNode } from "../../types";

export const KIND = { small: 0, notable: 1, keystone: 2, jewel: 3, mastery: 4, start: 5, attribute: 6, ascStart: 7 } as const;

const RADIUS: Record<number, number> = { 0: 24, 1: 40, 2: 58, 3: 40, 4: 0, 5: 72, 6: 22, 7: 46 };

const COLORS = {
  edge: "#2c241b",
  edgePlanned: "rgba(201,163,93,0.28)",
  edgeOn: "#b9924f",
  edgeFresh: "#f3d996",
  node: "#191410",
  nodeStroke: "#4a3c2c",
  nodeOnStroke: "#d6b06a",
  nodeFresh: "#fff0c2",
  planned: "rgba(201,163,93,0.45)",
  label: "#efd593",
};

export type Sprite = { img: HTMLImageElement | null; frames: TreeData["sprite"]["frames"] };

export type TreeCanvasHandle = { focus: (id: string, zoom?: number) => void; fit: (ids?: string[]) => void; zoomBy: (f: number) => void };

type Props = {
  nodes: Record<string, TreeNode>;
  edges: TreeEdge[];
  sprite: Sprite;
  allocated: Set<string>;
  fresh: Set<string>;
  planned: Set<string>;
  fitIds: string[];
  labels?: Record<string, string>;
  minScale?: number;
  maxScale?: number;
  padding?: number;
  interactive?: boolean;
  onHover?: (id: string | null, x: number, y: number) => void;
  onSelect?: (id: string) => void;
  className?: string;
  ariaLabel: string;
};

function angleDelta(a1: number, a2: number) {
  let d = a2 - a1;
  while (d <= -Math.PI) d += Math.PI * 2;
  while (d > Math.PI) d -= Math.PI * 2;
  return d;
}

const TreeCanvas = forwardRef<TreeCanvasHandle, Props>(function TreeCanvas(
  { nodes, edges, sprite, allocated, fresh, planned, fitIds, labels, minScale = 0.02, maxScale = 0.9, padding = 80, interactive = true, onHover, onSelect, className, ariaLabel },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ cx: 0, cy: 0, scale: 0.1, w: 0, h: 0, dpr: 1 });
  const frame = useRef(0);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number; moved: boolean } | null>(null);
  const hoverId = useRef<string | null>(null);
  const props = useRef({ nodes, edges, sprite, allocated, fresh, planned, labels });
  props.current = { nodes, edges, sprite, allocated, fresh, planned, labels };

  const draw = useCallback(() => {
    frame.current = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { cx, cy, scale, w, h, dpr } = view.current;
    const { nodes, edges, sprite, allocated, fresh, planned, labels } = props.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const sx = (x: number) => (x - cx) * scale + w / 2;
    const sy = (y: number) => (y - cy) * scale + h / 2;
    const margin = 120 / scale;
    const minX = cx - w / 2 / scale - margin, maxX = cx + w / 2 / scale + margin;
    const minY = cy - h / 2 / scale - margin, maxY = cy + h / 2 / scale + margin;
    const visible = (n: TreeNode) => n[0] >= minX && n[0] <= maxX && n[1] >= minY && n[1] <= maxY;

    // Edges in three passes so highlighted paths sit on top.
    const passes: { test: (a: string, b: string) => boolean; color: string; width: number; dash?: number[] }[] = [
      { test: (a, b) => !(isOn(a) && isOn(b)) && !(isPlan(a) && isPlan(b)), color: COLORS.edge, width: Math.max(1, 7 * scale) },
      { test: (a, b) => isPlan(a) && isPlan(b) && !(isOn(a) && isOn(b)), color: COLORS.edgePlanned, width: Math.max(1.2, 8 * scale), dash: [6, 6] },
      { test: (a, b) => isOn(a) && isOn(b) && !(fresh.has(a) || fresh.has(b)), color: COLORS.edgeOn, width: Math.max(2, 12 * scale) },
      { test: (a, b) => isOn(a) && isOn(b) && (fresh.has(a) || fresh.has(b)), color: COLORS.edgeFresh, width: Math.max(2.4, 14 * scale) },
    ];
    function isOn(id: string) { return allocated.has(id); }
    function isPlan(id: string) { return allocated.has(id) || planned.has(id); }
    for (const pass of passes) {
      ctx.beginPath();
      ctx.strokeStyle = pass.color;
      ctx.lineWidth = pass.width;
      ctx.setLineDash(pass.dash ?? []);
      for (const e of edges) {
        const a = nodes[e[0]], b = nodes[e[1]];
        if (!a || !b || !pass.test(e[0], e[1])) continue;
        if (!visible(a) && !visible(b)) continue;
        if (e.length === 4 && e[2] !== undefined && e[3] !== undefined) {
          const ccx = e[2], ccy = e[3];
          const r = Math.hypot(a[0] - ccx, a[1] - ccy);
          const a1 = Math.atan2(a[1] - ccy, a[0] - ccx);
          const a2 = Math.atan2(b[1] - ccy, b[0] - ccx);
          const d = angleDelta(a1, a2);
          ctx.moveTo(sx(a[0]), sy(a[1]));
          ctx.arc(sx(ccx), sy(ccy), r * scale, a1, a1 + d, d < 0);
        } else {
          ctx.moveTo(sx(a[0]), sy(a[1]));
          ctx.lineTo(sx(b[0]), sy(b[1]));
        }
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    const showIcons = scale > 0.07 && sprite.img;
    for (const id in nodes) {
      const n = nodes[id];
      const kind = n[2];
      if (kind === KIND.mastery || !visible(n)) continue;
      const r = Math.max(kind === KIND.small || kind === KIND.attribute ? 1.6 : 2.6, RADIUS[kind] * scale);
      const x = sx(n[0]), y = sy(n[1]);
      const on = allocated.has(id);
      const isFresh = fresh.has(id);
      const plan = planned.has(id);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.node;
      ctx.fill();
      if (showIcons && n[3] >= 0 && r > 7) {
        const f = sprite.frames[n[3]];
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r * 0.86, 0, Math.PI * 2);
        ctx.clip();
        ctx.globalAlpha = on ? 1 : plan ? 0.7 : 0.38;
        ctx.drawImage(sprite.img as HTMLImageElement, f[0], f[1], f[2], f[3], x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
        ctx.restore();
      } else if (on) {
        ctx.fillStyle = isFresh ? COLORS.nodeFresh : COLORS.nodeOnStroke;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.lineWidth = on ? Math.max(1.5, r * 0.16) : Math.max(1, r * 0.1);
      ctx.strokeStyle = isFresh ? COLORS.nodeFresh : on ? COLORS.nodeOnStroke : plan ? COLORS.planned : COLORS.nodeStroke;
      if (kind === KIND.keystone || kind === KIND.start) ctx.lineWidth *= 1.4;
      ctx.stroke();
      if ((on || isFresh) && (kind === KIND.notable || kind === KIND.keystone || kind === KIND.jewel)) {
        ctx.beginPath();
        ctx.arc(x, y, r + Math.max(2, r * 0.22), 0, Math.PI * 2);
        ctx.strokeStyle = isFresh ? "rgba(255,240,194,0.55)" : "rgba(214,176,106,0.35)";
        ctx.lineWidth = Math.max(1, r * 0.08);
        ctx.stroke();
      }
      if (hoverId.current === id) {
        ctx.beginPath();
        ctx.arc(x, y, r + 4, 0, Math.PI * 2);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    if (labels && scale > 0.11) {
      ctx.font = `600 ${Math.min(15, Math.max(11, 120 * scale))}px "Source Sans 3 Variable", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const id in labels) {
        const n = nodes[id];
        if (!n || !visible(n)) continue;
        const x = sx(n[0]), y = sy(n[1]) + RADIUS[n[2]] * scale + 6;
        const text = labels[id];
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(8,6,5,0.9)";
        ctx.strokeText(text, x, y);
        ctx.fillStyle = allocated.has(id) ? COLORS.label : "rgba(239,213,147,0.55)";
        ctx.fillText(text, x, y);
      }
    }
  }, []);

  const schedule = useCallback(() => {
    if (!frame.current) frame.current = requestAnimationFrame(draw);
  }, [draw]);

  const fit = useCallback((ids?: string[]) => {
    const list = (ids && ids.length ? ids : fitIds).map((id) => props.current.nodes[id]).filter(Boolean);
    const { w, h } = view.current;
    if (!list.length || !w || !h) return;
    const xs = list.map((n) => n[0]), ys = list.map((n) => n[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    view.current.cx = (x0 + x1) / 2;
    view.current.cy = (y0 + y1) / 2;
    view.current.scale = Math.min(maxScale, Math.max(minScale, Math.min((w - padding * 2) / Math.max(1, x1 - x0), (h - padding * 2) / Math.max(1, y1 - y0))));
    schedule();
  }, [fitIds, maxScale, minScale, padding, schedule]);

  useImperativeHandle(ref, () => ({
    focus(id, zoom = 0.2) {
      const n = props.current.nodes[id];
      if (!n) return;
      view.current.cx = n[0];
      view.current.cy = n[1];
      view.current.scale = Math.max(view.current.scale, zoom);
      hoverId.current = id;
      schedule();
    },
    fit,
    zoomBy(f) {
      view.current.scale = Math.min(maxScale, Math.max(minScale, view.current.scale * f));
      schedule();
    },
  }), [fit, maxScale, minScale, schedule]);

  // Fit before the parent can focus a specific passive on a direct link.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let first = true;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (!rect.width || !rect.height) return;
      if (!first && view.current.w === rect.width && view.current.h === rect.height && view.current.dpr === dpr) return;
      view.current.w = rect.width;
      view.current.h = rect.height;
      view.current.dpr = dpr;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      if (first) { first = false; fit(); }
      schedule();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [fit, schedule]);

  useEffect(() => { schedule(); }, [nodes, edges, sprite, allocated, fresh, planned, labels, schedule]);
  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    // StrictMode reuses refs after cleanup. Let the next mount schedule a draw.
    frame.current = 0;
  }, []);

  const pick = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const { cx, cy, scale, w, h } = view.current;
    const wx = (clientX - rect.left - w / 2) / scale + cx;
    const wy = (clientY - rect.top - h / 2) / scale + cy;
    let best: string | null = null, bestD = Infinity;
    const nodes = props.current.nodes;
    for (const id in nodes) {
      const n = nodes[id];
      if (n[2] === KIND.mastery) continue;
      const r = Math.max(RADIUS[n[2]], 7 / scale) + 6 / scale;
      const d = Math.hypot(n[0] - wx, n[1] - wy);
      if (d < r && d < bestD) { best = id; bestD = d; }
    }
    return { id: best, x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  // Wheel needs a non-passive listener.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !interactive) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const v = view.current;
      const mx = event.clientX - rect.left - v.w / 2, my = event.clientY - rect.top - v.h / 2;
      const wx = mx / v.scale + v.cx, wy = my / v.scale + v.cy;
      const next = Math.min(maxScale, Math.max(minScale, v.scale * Math.exp(-event.deltaY * 0.0015)));
      v.scale = next;
      v.cx = wx - mx / next;
      v.cy = wy - my / next;
      schedule();
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [interactive, maxScale, minScale, schedule]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      role="img"
      aria-label={ariaLabel}
      onPointerDown={(event) => {
        if (!interactive) return;
        (event.target as HTMLCanvasElement).setPointerCapture(event.pointerId);
        drag.current = { x: event.clientX, y: event.clientY, cx: view.current.cx, cy: view.current.cy, moved: false };
        canvasRef.current?.classList.add("dragging");
      }}
      onPointerMove={(event) => {
        const d = drag.current;
        if (d) {
          const dx = event.clientX - d.x, dy = event.clientY - d.y;
          if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
          view.current.cx = d.cx - dx / view.current.scale;
          view.current.cy = d.cy - dy / view.current.scale;
          schedule();
          return;
        }
        const hit = pick(event.clientX, event.clientY);
        const id = hit?.id ?? null;
        if (id !== hoverId.current) { hoverId.current = id; schedule(); }
        onHover?.(id, hit?.x ?? 0, hit?.y ?? 0);
      }}
      onPointerUp={(event) => {
        const d = drag.current;
        drag.current = null;
        canvasRef.current?.classList.remove("dragging");
        if (d && !d.moved) {
          const hit = pick(event.clientX, event.clientY);
          if (hit?.id) onSelect?.(hit.id);
        }
      }}
      onPointerCancel={() => {
        drag.current = null;
        canvasRef.current?.classList.remove("dragging");
        onHover?.(null, 0, 0);
      }}
      onPointerLeave={() => {
        if (!drag.current) { hoverId.current = null; schedule(); onHover?.(null, 0, 0); }
      }}
      onDoubleClick={(event) => {
        if (!interactive) return;
        const rect = canvasRef.current!.getBoundingClientRect();
        const v = view.current;
        v.cx += (event.clientX - rect.left - v.w / 2) / v.scale;
        v.cy += (event.clientY - rect.top - v.h / 2) / v.scale;
        v.scale = Math.min(maxScale, v.scale * 1.8);
        schedule();
      }}
    />
  );
});

export default TreeCanvas;

/** Small CSS sprite icon from the official passive sprite sheet. */
export function SpriteIcon({ sprite, frame, size, className }: { sprite: TreeData["sprite"]; frame: number; size: number; className?: string }) {
  const f = sprite.frames[frame];
  if (!f) return <span className={className} style={{ width: size, height: size }} />;
  const k = size / f[2];
  return (
    <span
      className={className}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        display: "inline-block",
        backgroundImage: `url(./${sprite.image})`,
        backgroundSize: `${sprite.w * k}px ${sprite.h * k}px`,
        backgroundPosition: `${-f[0] * k}px ${-f[1] * k}px`,
      }}
    />
  );
}
