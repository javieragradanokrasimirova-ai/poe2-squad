import { forwardRef, useCallback, useImperativeHandle, useLayoutEffect, useRef } from "react";
import type { TreeData, TreeEdge, TreeNode } from "../../types";
import { nodeArt } from "../../art";
import { colors, type Paint } from "./passives";

export type Camera = { fit: (ids: string[]) => void; zoom: (k: number) => void; focus: (id: string) => void };
type GraphProps = {
  nodes: Record<string, TreeNode>; edges: TreeEdge[]; sprite?: TreeData["sprite"]; image?: HTMLImageElement | null;
  states: Record<string, Paint>; numbered: string[]; selected?: string; labels?: Record<string, string>;
  initial: string[]; small?: boolean; aria: string;
  hover?: (id: string | null, x: number, y: number) => void;
  select?: (id: string) => void;
};
type Lens = { x: number; y: number; w: number; h: number; scale: number; dpr: number };
const size = [24,40,58,40,0,66,23,48];
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
const limits = (scale: number) => clamp(scale, .008, 1.15);
const order: Paint[] = ["blank","later","stage","other","refund","owned","next"];
const tau = Math.PI * 2;

function render(canvas: HTMLCanvasElement, p: GraphProps, v: Lens, hover: string | null, local: Map<string,HTMLImageElement>) {
  const ctx = canvas.getContext("2d");
  if (!ctx || !v.w || !v.h) return;
  const { w,h,scale: k,dpr } = v;
  const { nodes, edges, states, image, sprite, selected, numbered, labels, small } = p;
  const X = (x: number) => w / 2 + (x - v.x) * k;
  const Y = (y: number) => h / 2 + (y - v.y) * k;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  const paths = Object.fromEntries(order.map(s => [s, new Path2D()])) as Record<Paint, Path2D>;
  const style = (a: Paint = "blank", b: Paint = "blank") => {
    if (a === "blank" || b === "blank") return "blank";
    if (a === "refund" || b === "refund") return "refund";
    if (a === "other" || b === "other") return "other";
    if (a === "later" || b === "later") return "later";
    if (a === "stage" || b === "stage") return "stage";
    return a === "next" || b === "next" ? "next" : "owned";
  };
  const outside = (n: TreeNode) => Math.abs(X(n[0]) - w / 2) > w / 2 + 125 || Math.abs(Y(n[1]) - h / 2) > h / 2 + 125;
  for (const [a,b,x,y] of edges) {
    const n = nodes[a], m = nodes[b];
    if (!n || !m || (outside(n) && outside(m))) continue;
    const path = paths[style(states[a], states[b])];
    path.moveTo(X(n[0]), Y(n[1]));
    if (x != null && y != null) {
      const t = Math.atan2(n[1] - y, n[0] - x);
      const u = Math.atan2(m[1] - y, m[0] - x);
      const delta = Math.atan2(Math.sin(u - t), Math.cos(u - t));
      path.arc(X(x), Y(y), Math.hypot(n[0]-x,n[1]-y)*k, t, t + delta, delta < 0);
    } else path.lineTo(X(m[0]),Y(m[1]));
  }
  for (const key of order) {
    const plain = key === "blank";
    ctx.globalAlpha = plain ? .52 : key === "later" ? .75 : .97;
    ctx.strokeStyle = plain ? "#415464" : colors[key];
    ctx.lineWidth = plain ? clamp(4*k,.85,3.8) : key === "next" ? clamp(10*k,2.4,6) : clamp(8*k,1.7,5);
    ctx.setLineDash(key === "later" ? [5,5] : key === "refund" ? [3,3] : []);
    ctx.stroke(paths[key]);
  }
  ctx.globalAlpha = 1; ctx.setLineDash([]);
  const ring = (x: number,y: number,r: number) => { ctx.beginPath(); ctx.arc(x,y,r,0,tau); };
  const badge = (x: number,y: number, text: string) => {
    const r = small ? 8 : 10;
    ring(x,y,r); ctx.fillStyle = "#ffda8b"; ctx.fill();
    ctx.strokeStyle = "#3e2d17"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#1a1b1b"; ctx.font = "750 " + (small ? 11 : 14) + "px 'Source Sans 3 Variable', sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(text,x,y+.5);
  };
  const later: Array<() => void> = [];
  const textBoxes: { x:number; y:number; half:number }[] = [];
  for (const id in nodes) {
    const n = nodes[id], kind = n[2];
    if (kind === 4 || outside(n)) continue;
    const state = states[id] ?? "blank";
    const on = state !== "blank";
    const x = X(n[0]), y = Y(n[1]);
    const big = [1,2,3,5,7].includes(kind);
    const r = Math.max(on ? big ? 3.9 : 2.6 : big ? 2.1 : 1.1, size[kind] * k * (!sprite && kind===1 ? 1.33 : 1));
    const color = colors[state];
    ring(x,y,r);
    ctx.fillStyle = on ? "#141a20" : "#10171e"; ctx.fill();
    const icon = local.get(id);
    const f = kind !== 5 && kind !== 7 ? sprite?.frames[n[3]] : undefined;
    if (r >= 5 && icon?.naturalWidth) {
      ctx.save(); ring(x,y,r*.92); ctx.clip();
      ctx.globalAlpha = on ? 1 : .55;
      const radius = r * (kind === 5 || kind === 7 ? .8 : .94);
      ctx.drawImage(icon,x-radius,y-radius,radius*2,radius*2);
      ctx.restore();
    } else if (r >= 5 && image && f && image.naturalWidth) {
      ctx.save(); ring(x,y,r*.92); ctx.clip();
      ctx.globalAlpha = on ? state === "later" ? .67 : 1 : .44;
      ctx.drawImage(image, f[0],f[1],f[2],f[3], x-r*.93,y-r*.93,r*1.86,r*1.86);
      ctx.restore();
    } else if (on) {
      ring(x,y,r*.55); ctx.fillStyle = color; ctx.fill();
    }
    ring(x,y,r); ctx.lineWidth = on ? clamp(r*.135,1.5,3.8) : clamp(r*.07,.7,1.8);
    ctx.strokeStyle = color; ctx.stroke();
    if (on && (big || state === "next") && r > 4) {
      ring(x,y,r+3.3); ctx.lineWidth = 1; ctx.globalAlpha = .68; ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (state === "refund" && r >= 3) {
      ctx.strokeStyle = colors.refund; ctx.lineWidth = clamp(r*.2,1.6,4);
      ctx.beginPath(); ctx.moveTo(x-r*.88,y+r*.88); ctx.lineTo(x+r*.88,y-r*.88); ctx.stroke();
    }
    if (id === selected || id === hover) {
      ctx.lineWidth = 1.7; ctx.strokeStyle = "#fff2cc"; ring(x,y,r+7); ctx.stroke();
      for (let i=0;i<4;i++) {
        const a = i*tau/4, t = r+10;
        ctx.beginPath();ctx.moveTo(x+t*Math.cos(a),y+t*Math.sin(a));
        ctx.lineTo(x+(t+5)*Math.cos(a),y+(t+5)*Math.sin(a));ctx.stroke();
      }
    }
    const num = numbered.indexOf(id);
    if (num >= 0 && k > (small ? .09 : .075)) later.push(() => badge(x + r*.9 + 3, y - r*.88 - 3, String(num+1)));
    if (!small && k >= .155 && labels?.[id]) {
      const text = labels[id], top = y + r + 12;
      ctx.font = "610 14px 'Source Sans 3 Variable',sans-serif";
      const half = ctx.measureText(text).width/2 + 4;
      if (x < half || x+half > w || textBoxes.some(b => Math.abs(b.x-x) < b.half+half && Math.abs(b.y-top) < 20)) continue;
      textBoxes.push({ x, y:top, half });
      later.push(() => {
        ctx.font = "610 14px 'Source Sans 3 Variable',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "top";
        ctx.lineWidth = 4; ctx.strokeStyle = "#090f15"; ctx.strokeText(text, x, top);
        ctx.fillStyle = color; ctx.fillText(text, x, top);
      });
    }
  }
  later.forEach(f => f());
}

/** Canvas performs only inspection and navigation. Marking a point is a separate explicit control. */
export const RouteCanvas = forwardRef<Camera, GraphProps>(function RouteCanvas(props, ref) {
  const element = useRef<HTMLCanvasElement>(null);
  const view = useRef<Lens>({ x:0, y:0, w:0, h:0, dpr:1, scale:.2 });
  const hot = useRef<string | null>(null);
  const fingers = useRef(new Map<number, [number, number]>());
  const moved = useRef(false);
  const pending = useRef(0);
  const last = useRef(props);
  const local = useRef(new Map<string,HTMLImageElement>());
  last.current = props;
  const paint = useCallback(() => {
    if (pending.current) return;
    pending.current = requestAnimationFrame(() => {
      pending.current = 0;
      if (element.current) render(element.current, last.current, view.current, hot.current, local.current);
    });
  }, []);
  useLayoutEffect(() => {
    const images = new Map<string,HTMLImageElement>();
    for (const [id,n] of Object.entries(props.nodes)) {
      const url = nodeArt(n[2], n[4], !props.sprite);
      if (!url) continue;
      let img = images.get(url);
      if (!img) {
        img = new Image();
        img.onload = paint;
        img.src = url;
        images.set(url,img);
      }
      local.current.set(id,img);
    }
    return () => {
      for (const img of images.values()) img.onload = null;
      local.current.clear();
    };
  },[props.nodes,props.sprite,paint]);
  const clear = useCallback(() => { hot.current = null; last.current.hover?.(null,0,0); }, []);
  const fit = useCallback((ids: string[]) => {
    const { nodes, small } = last.current;
    const v = view.current, list = ids.map(id => nodes[id]).filter(Boolean);
    if (!list.length || !v.w || !v.h) return;
    const xx = list.map(n => n[0]), yy = list.map(n => n[1]);
    const left = Math.min(...xx), right = Math.max(...xx), top = Math.min(...yy), bottom = Math.max(...yy);
    const padding = small ? 37 : clamp(Math.min(v.w,v.h)*.14, 54, 100);
    v.x = (left+right)/2; v.y = (top+bottom)/2;
    v.scale = limits(Math.min(small ? .44 : .81, (v.w-2*padding)/Math.max(1,right-left), (v.h-2*padding)/Math.max(1,bottom-top)));
    clear(); paint();
  }, [paint,clear]);
  const zoom = useCallback((factor: number, dx = 0, dy = 0) => {
    const v = view.current, k = limits(v.scale * factor);
    v.x += dx/v.scale - dx/k; v.y += dy/v.scale - dy/k; v.scale = k;
    clear(); paint();
  }, [clear,paint]);
  useImperativeHandle(ref, () => ({ fit, zoom, focus(id) {
    const n = last.current.nodes[id];
    if (!n) return;
    const v = view.current;
    v.x = n[0]; v.y = n[1]; v.scale = Math.max(.56, v.scale); clear(); paint();
  }}), [fit,zoom,clear,paint]);
  useLayoutEffect(() => {
    const el = element.current!;
    const sizeCanvas = () => {
      const rect = el.getBoundingClientRect();
      const v = view.current;
      if (!rect.width || !rect.height) return;
      const first = !v.w;
      v.dpr = Math.min(2, window.devicePixelRatio || 1);
      v.w = rect.width; v.h = rect.height;
      el.width = Math.round(v.w*v.dpr); el.height = Math.round(v.h*v.dpr);
      if (first || last.current.small) fit(last.current.initial);
      else paint();
    };
    const wheel = (e: WheelEvent) => {
      if (last.current.small || e.ctrlKey) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoom(Math.exp(-e.deltaY*.0017), e.clientX-r.left-r.width/2, e.clientY-r.top-r.height/2);
    };
    const observer = new ResizeObserver(sizeCanvas);
    observer.observe(el); sizeCanvas();
    el.addEventListener("wheel",wheel,{passive:false});
    return () => { observer.disconnect(); el.removeEventListener("wheel",wheel); cancelAnimationFrame(pending.current); pending.current = 0; };
  },[fit,paint,zoom]);
  useLayoutEffect(paint, [paint,props.nodes,props.image,props.states,props.selected,props.labels,props.numbered]);
  const hit = (clientX: number, clientY: number) => {
    const rect = element.current!.getBoundingClientRect();
    const x = clientX - rect.left, y = clientY - rect.top, v = view.current;
    const wx = v.x + (x-v.w/2)/v.scale, wy = v.y + (y-v.h/2)/v.scale;
    let id: string | null = null, nearest = Infinity;
    const nodes = last.current.nodes;
    for (const key in nodes) {
      const n = nodes[key];
      if (n[2] === 4) continue;
      const dist = (n[0]-wx) ** 2 + (n[1]-wy) ** 2;
      const radius = size[n[2]] * (!last.current.sprite && n[2]===1 ? 1.33 : 1);
      if (dist < nearest && dist < (Math.max(10/v.scale, radius)+4/v.scale)**2) { nearest=dist; id=key; }
    }
    return {id,x,y};
  };
  const active = fingers.current;
  return <canvas ref={element} role="img" aria-label={props.aria} tabIndex={props.small ? undefined : 0}
    onKeyDown={e => {
      const v = view.current;
      const d = 64/v.scale;
      switch (e.key) {
        case "ArrowUp": v.y -= d; break;
        case "ArrowDown": v.y += d; break;
        case "ArrowRight": v.x += d; break;
        case "ArrowLeft": v.x -= d; break;
        case "+": case "=": zoom(1.3); break;
        case "-": zoom(1/1.3); break;
        case "Home": fit(props.initial); break;
        case "Escape": clear(); paint(); break;
        default: return;
      }
      e.preventDefault(); clear(); paint();
    }}
    onPointerDown={e => {
      if (props.small || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      active.set(e.pointerId,[e.clientX,e.clientY]); moved.current=active.size>1;
      clear();
    }}
    onPointerMove={e => {
      if (props.small) return;
      const prev = active.get(e.pointerId);
      if (prev) {
        const dx = e.clientX-prev[0], dy = e.clientY-prev[1];
        if (!moved.current && Math.abs(dx)+Math.abs(dy) < 4) return;
        moved.current = true;
        const other = [...active.entries()].find(([id]) => id !== e.pointerId)?.[1];
        if (other) {
          const old = Math.hypot(prev[0]-other[0],prev[1]-other[1]);
          const distance = Math.hypot(e.clientX-other[0],e.clientY-other[1]);
          const r=e.currentTarget.getBoundingClientRect();
          if (old>2 && distance>2) zoom(distance/old,other[0]-r.left-r.width/2,other[1]-r.top-r.height/2);
        } else {
          view.current.x -= dx/view.current.scale; view.current.y -= dy/view.current.scale; paint();
        }
        active.set(e.pointerId,[e.clientX,e.clientY]);
      } else if (e.pointerType === "mouse") {
        const {id,x,y} = hit(e.clientX,e.clientY);
        if (hot.current !== id) { hot.current=id; props.hover?.(id,x,y); paint(); }
      }
    }}
    onPointerUp={e => {
      if (!active.delete(e.pointerId) || moved.current) return;
      const {id} = hit(e.clientX,e.clientY);
      if (id) props.select?.(id);
    }}
    onPointerCancel={e => { active.delete(e.pointerId); clear(); paint(); }}
    onPointerLeave={() => { if (!active.size) { clear(); paint(); } }}
    onDoubleClick={e => {
      if (props.small) return;
      const r = e.currentTarget.getBoundingClientRect();
      zoom(1.6, e.clientX-r.left-r.width/2, e.clientY-r.top-r.height/2);
    }}/>;
});
