import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  IconBrush,
  IconEraser,
  IconBucket,
  IconArrowBackUp,
  IconTrash,
  IconLine,
  IconSquare,
  IconCircle,
  IconArrowUpRight,
  IconPalette,
} from "@tabler/icons-react";
import { ink, type Segment } from "@game/shared";
import { board } from "./renderer";
import { send } from "./realtime";
type Point = Segment["points"][number];
const tools = [
  ["brush", "Brush (B)", IconBrush],
  ["eraser", "Eraser (E)", IconEraser],
  ["fill", "Fill (F)", IconBucket],
] as const;
const shapes = [
  ["line", "Straight line", IconLine],
  ["arrow", "Arrow", IconArrowUpRight],
  ["rectangle", "Rectangle", IconSquare],
  ["ellipse", "Ellipse", IconCircle],
] as const;
type Shape = (typeof shapes)[number][0];
// Send each shape as one ordinary brush stroke, including its closing point.
function outline(
  shape: Shape,
  start: Point,
  end: Point,
  width: number,
): Point[] {
  const [x, y] = start,
    [u, v] = end;
  const dx = u - x,
    dy = v - y;
  if (shape === "rectangle") return [start, [u, y], end, [x, v], start];
  if (shape === "ellipse") {
    return Array.from({ length: 97 }, (_, i): Point => {
      const a = (i * Math.PI) / 48;
      return [
        Math.round(x + (dx * (1 + Math.cos(a))) / 2),
        Math.round(y + (dy * (1 + Math.sin(a))) / 2),
      ];
    });
  }
  if (shape === "arrow") {
    const angle = Math.atan2(dy, dx);
    const length = Math.min(Math.hypot(dx, dy) * 0.4, Math.max(36, width * 4));
    const tip = (a: number): Point => [
      Math.max(0, Math.min(1599, Math.round(u - length * Math.cos(a)))),
      Math.max(0, Math.min(999, Math.round(v - length * Math.sin(a)))),
    ];
    return [start, end, tip(angle - 0.55), end, tip(angle + 0.55)];
  }
  return [start, end];
}
const colors = ["Black", "Vermilion", "Amber", "Green", "Blue"];
const attach = (el: HTMLCanvasElement | null) => board.attach(el);
function SizePicker({
  width,
  choose,
  disabled,
  label,
}: {
  width: number;
  choose: (size: number) => void;
  disabled: boolean;
  label: string;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const delay = useRef<number | undefined>(undefined);
  const [position, setPosition] = useState<{ left: number; bottom: number }>();
  function open() {
    clearTimeout(delay.current);
    if (disabled || !trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const half = Math.min(152, window.innerWidth / 2 - 8);
    setPosition({
      left: Math.max(
        half + 8,
        Math.min(window.innerWidth - half - 8, rect.left + rect.width / 2),
      ),
      bottom: window.innerHeight - rect.top,
    });
  }
  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(undefined);
    const outside = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target))
        close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (root.current?.contains(document.activeElement))
          trigger.current?.focus();
        close();
      }
    };
    window.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", escape);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      clearTimeout(delay.current);
      window.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [position]);
  return (
    <div
      ref={root}
      className="size-picker"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") open();
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse")
          delay.current = window.setTimeout(() => setPosition(undefined), 180);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setPosition(undefined);
      }}
    >
      <button
        ref={trigger}
        className="width-control"
        disabled={disabled}
        aria-label={"Stroke width " + width + " · " + label}
        aria-expanded={!!position}
        onClick={open}
      >
        <span className="dot" style={{ width: width / 2 + 2 }} />
        {width}
      </button>
      {position && (
        <div className="size-menu" style={position}>
          <div className="panel" role="group" aria-label={label + " sizes"}>
            {[2, 6, 12, 16, 24, 32, 48, 64].map((size) => (
              <button
                key={size}
                aria-label={label + " size " + size}
                aria-pressed={size === width}
                onClick={() => {
                  choose(size);
                  setPosition(undefined);
                  trigger.current?.focus({ preventScroll: true });
                }}
              >
                <span className="dot" style={{ width: size / 2 + 2 }} />
                {size}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
export function Canvas({
  enabled,
  turnId,
}: {
  enabled: boolean;
  turnId: string;
}) {
  const [tool, setTool] = useState<Segment["tool"] | Shape>("brush"),
    [custom, setCustom] = useState("#974d74"),
    [color, setColor] = useState<Segment["color"]>(ink[0]),
    [brush, setBrush] = useState(16),
    [eraser, setEraser] = useState(32);
  const width = tool === "eraser" ? eraser : brush;
  const lastFlush = useRef(0);
  const preview = useRef<SVGPolylineElement>(null);
  function cancelShape() {
    preview.current?.removeAttribute("points");
    live.current = null;
  }
  const live = useRef<{ last: Point; id: string; pointer: number } | null>(
      null,
    ),
    queue = useRef<Segment[]>([]),
    frame = useRef(0),
    cursor = useRef<HTMLSpanElement>(null),
    pos = useRef<Point>([800, 500]);
  function onFrame(time: number) {
    if (time - lastFlush.current < 11.5) {
      frame.current = requestAnimationFrame(onFrame);
      return;
    }
    lastFlush.current = time;
    flush();
  }
  function flush() {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (!queue.current.length || board.turnId !== turnId) return;
    const batchId = crypto.randomUUID();
    board.pending.add(batchId);
    void send("canvas:batch", {
      turnId,
      batchId,
      segments: queue.current.splice(0),
    });
  }
  function segment(pt: Point, end: boolean) {
    const pen = live.current;
    if (!pen) return;
    if (tool !== "brush" && tool !== "fill" && tool !== "eraser") {
      const points = outline(tool, pen.last, pt, width);
      if (!end) {
        preview.current?.setAttribute("points", points.join(" "));
        return;
      }
      cancelShape();
      const stroke: Segment = {
        strokeId: pen.id,
        tool: "brush",
        color,
        width,
        points,
        end,
      };
      if (
        queue.current.reduce((sum, s) => sum + s.points.length, points.length) >
        128
      )
        flush();
      queue.current.push(stroke);
      board.paint(stroke);
      if (!frame.current) frame.current = requestAnimationFrame(onFrame);
      return;
    }
    const points: Point[] = tool === "fill" ? [pt] : [pen.last, pt];
    const previous = queue.current.at(-1);
    if (previous && previous.strokeId === pen.id && tool !== "fill") {
      previous.points.push(pt);
      previous.end = end;
    } else
      queue.current.push({
        strokeId: pen.id,
        tool,
        color,
        width,
        points: [...points],
        end,
      });
    board.paint({ strokeId: pen.id, tool, color, width, points, end });
    pen.last = pt;
    if (end) live.current = null;
    if (
      queue.current.length >= 24 ||
      queue.current.reduce((n, s) => n + s.points.length, 0) >= 128
    )
      flush();
    else if (!frame.current) frame.current = requestAnimationFrame(onFrame);
  }
  function start(pt: Point, pointer: number) {
    if (!enabled || live.current) return;
    live.current = { id: crypto.randomUUID(), last: pt, pointer };
    segment(pt, tool === "fill");
  }
  function point(e: PointerEvent<HTMLCanvasElement>): Point {
    const r = e.currentTarget.getBoundingClientRect();
    return [
      Math.max(
        0,
        Math.min(1599, Math.floor(((e.clientX - r.left) * 1600) / r.width)),
      ),
      Math.max(
        0,
        Math.min(999, Math.floor(((e.clientY - r.top) * 1000) / r.height)),
      ),
    ];
  }
  function edit(key: "canvas:undo" | "canvas:clear") {
    if (enabled) {
      cancelShape();
      flush();
      void send(key, { turnId });
    }
  }
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      queue.current = [];
      cancelShape();
      frame.current = 0;
    },
    [enabled, turnId],
  );
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        !enabled ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          e.target.matches("input,textarea,select"))
      )
        return;
      const key = e.key.toLowerCase();
      if (live.current) {
        if (key === "escape" && preview.current?.hasAttribute("points"))
          cancelShape();
        return;
      }
      if (key === "z") edit("canvas:undo");
      if (key === "b") setTool("brush");
      if (key === "e") setTool("eraser");
      if (key === "f") setTool("fill");
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  return (
    <>
      <div className="paper">
        <div className="surface">
          <canvas
            width={1600}
            height={1000}
            ref={attach}
            tabIndex={enabled ? 0 : -1}
            aria-label="Drawing canvas. Move with arrows, press space to start or stop drawing. Shift moves faster."
            onKeyDown={(e) => {
              if (!enabled) return;
              const [x, y] = pos.current,
                d = e.shiftKey ? 40 : 8;
              if (e.key === " ") {
                e.preventDefault();
                if (!e.repeat) {
                  if (live.current) segment(pos.current, true);
                  else start(pos.current, -1);
                }
              }
              if (!e.key.startsWith("Arrow")) return;
              e.preventDefault();
              pos.current = [
                Math.min(
                  1599,
                  Math.max(
                    0,
                    x +
                      (e.key === "ArrowLeft"
                        ? -d
                        : e.key === "ArrowRight"
                          ? d
                          : 0),
                  ),
                ),
                Math.min(
                  999,
                  Math.max(
                    0,
                    y +
                      (e.key === "ArrowUp"
                        ? d * -1
                        : e.key === "ArrowDown"
                          ? d
                          : 0),
                  ),
                ),
              ];
              if (cursor.current) {
                cursor.current.style.left = pos.current[0] / 16 + "%";
                cursor.current.style.top = pos.current[1] / 10 + "%";
              }
              if (live.current?.pointer === -1) segment(pos.current, false);
            }}
            onBlur={() => {
              if (live.current?.pointer === -1) segment(pos.current, true);
            }}
            onPointerDown={(e) => {
              if (enabled && e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId);
                start(point(e), e.pointerId);
              }
            }}
            onPointerMove={(e) => {
              if (enabled && live.current?.pointer === e.pointerId)
                segment(point(e), false);
            }}
            onPointerUp={(e) => {
              if (enabled && live.current?.pointer === e.pointerId)
                segment(point(e), true);
            }}
            onLostPointerCapture={(e) => {
              if (live.current?.pointer === e.pointerId)
                segment(live.current.last, true);
            }}
          />
          <span className="cursor-mark" ref={cursor} />
          <svg
            className="shape-preview"
            viewBox="0 0 1600 1000"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              ref={preview}
              fill="none"
              stroke={color}
              strokeWidth={width}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>
      <div className="toolbar panel" role="group" aria-label="Drawing tools">
        {ink.map((c, i) => (
          <button
            key={c}
            disabled={!enabled}
            title={colors[i]}
            aria-label={colors[i]}
            aria-pressed={c === color}
            className="swatch"
            style={{ background: c }}
            onClick={() => {
              setColor(c);
              if (tool === "eraser") setTool("brush");
            }}
          />
        ))}
        <label
          className="custom-ink"
          title="Custom color"
          style={{ borderColor: custom }}
          data-active={!ink.some((c) => c === color)}
        >
          <IconPalette aria-hidden="true" />
          <input
            type="color"
            aria-label="Custom color"
            value={custom}
            disabled={!enabled}
            onClick={() => {
              setColor(custom);
              if (tool === "eraser") setTool("brush");
            }}
            onChange={(e) => {
              setCustom(e.target.value);
              setColor(e.target.value);
              if (tool === "eraser") setTool("brush");
            }}
          />
        </label>
        <i />
        {tools.map(([id, label, Icon]) => (
          <button
            key={id}
            disabled={!enabled}
            title={label}
            aria-label={label}
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
          >
            <Icon />
          </button>
        ))}
        <SizePicker
          key={tool + enabled}
          width={width}
          choose={tool === "eraser" ? setEraser : setBrush}
          disabled={!enabled || tool === "fill"}
          label={tool === "eraser" ? "Eraser" : "Brush"}
        />
        <i />
        {shapes.map(([id, label, Icon]) => (
          <button
            key={id}
            disabled={!enabled}
            title={label}
            aria-label={label}
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
          >
            <Icon />
          </button>
        ))}
        <i />
        <button
          disabled={!enabled}
          aria-label="Undo (Z)"
          title="Undo (Z)"
          onClick={() => edit("canvas:undo")}
        >
          <IconArrowBackUp />
        </button>
        <button
          disabled={!enabled}
          aria-label="Clear canvas"
          title="Clear canvas"
          onClick={() => edit("canvas:clear")}
        >
          <IconTrash />
        </button>
      </div>
    </>
  );
}
