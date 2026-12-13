import { useEffect, useRef, useState, type PointerEvent } from "react";
import {
  IconBrush,
  IconEraser,
  IconBucket,
  IconArrowBackUp,
  IconTrash,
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
const colors = ["Black", "Vermilion", "Amber", "Green", "Blue"];
const attach = (el: HTMLCanvasElement | null) => board.attach(el);
export function Canvas({
  enabled,
  turnId,
}: {
  enabled: boolean;
  turnId: string;
}) {
  const [tool, setTool] = useState<Segment["tool"]>("brush"),
    [color, setColor] = useState<Segment["color"]>(ink[0]),
    [width, setWidth] = useState(16);
  const lastFlush = useRef(0);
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
      live.current = null;
      flush();
      void send(key, { turnId });
    }
  }
  useEffect(
    () => () => {
      cancelAnimationFrame(frame.current);
      queue.current = [];
      live.current = null;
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
        <button
          className="width-control"
          disabled={!enabled}
          aria-label={"Stroke width " + width}
          title={"Stroke width " + width + " · click to change"}
          onClick={() => setWidth(width === 16 ? 32 : width === 32 ? 6 : 16)}
        >
          <span className="dot" style={{ width: width / 2 + 2 }} />
          {width}
        </button>
        <button
          className="ml-auto"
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
