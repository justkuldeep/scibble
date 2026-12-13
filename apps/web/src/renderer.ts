import type { Output, Segment } from "@game/shared";
const W = 1600,
  H = 1000;
type Point = Segment["points"][number];
type Packet = Extract<Output[keyof Output], { sequence: number }>;
function fill(ctx: CanvasRenderingContext2D, [x, y]: Point, color: string) {
  const image = ctx.getImageData(0, 0, W, H);
  const pixels = new Uint32Array(image.data.buffer);
  const start = y * W + x,
    from = pixels[start];
  const rgba = new Uint8Array([
    parseInt(color.slice(1, 3), 16),
    parseInt(color.slice(3, 5), 16),
    parseInt(color.slice(5), 16),
    255,
  ]);
  const to = new Uint32Array(rgba.buffer)[0];
  if (from === to) return;
  const stack = new Int32Array(W * H);
  let n = 0;
  function visit(i: number) {
    if (pixels[i] === from) {
      pixels[i] = to;
      stack[n++] = i;
    }
  }
  visit(start);
  while (n) {
    const i = stack[--n];
    if (i % W) visit(i - 1);
    if (i % W !== W - 1) visit(i + 1);
    visit(i - W);
    visit(i + W);
  }
  ctx.putImageData(image, 0, 0);
}
class Board {
  canvas?: HTMLCanvasElement;
  turnId = "";
  seq = 0;
  history: Segment[] = [];
  pending = new Set<string>();
  reset(turnId: string) {
    this.turnId = turnId;
    this.seq = 0;
    this.history = [];
    this.pending.clear();
    this.redraw();
  }
  attach(el: HTMLCanvasElement | null) {
    this.canvas = el ?? undefined;
    this.redraw();
  }
  redraw() {
    this.canvas?.getContext("2d")?.clearRect(0, 0, W, H);
    for (const seg of this.history) this.paint(seg);
  }
  paint(s: Segment) {
    const ctx = this.canvas?.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    if (s.tool === "fill") {
      fill(ctx, s.points[0], s.color);
      return;
    }
    ctx.globalCompositeOperation =
      s.tool === "eraser" ? "destination-out" : "source-over";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width;
    // Draw identical primitives locally, in remote batches and on replay.
    // Canvas can discard zero-length paths, so render taps as filled discs.
    ctx.fillStyle = s.color;
    const points = s.points;
    for (let i = Math.min(1, points.length - 1); i < points.length; i++) {
      const [x, y] = points[i];
      const [px, py] = points[Math.max(0, i - 1)];
      ctx.beginPath();
      if (x === px && y === py) {
        ctx.arc(x, y, s.width / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
  }
  receive(data: Packet) {
    if (data.turnId !== this.turnId) return true;
    if ("reset" in data) {
      if (data.reset) this.reset(data.turnId);
    } else if (data.sequence !== this.seq + 1) return false;
    this.seq = data.sequence;
    if ("segments" in data) {
      this.history.push(...data.segments);
      if ("batchId" in data && this.pending.delete(data.batchId)) return true;
      for (const seg of data.segments) this.paint(seg);
    } else {
      this.history =
        "strokeId" in data
          ? this.history.filter((s) => s.strokeId !== data.strokeId)
          : [];
      this.redraw();
    }
    return true;
  }
}
export const board = new Board();
