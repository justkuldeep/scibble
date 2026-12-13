import express from "express";
import { createServer } from "node:http";
import { randomInt } from "node:crypto";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import pino from "pino";
import { events, commands, result, type Input, type Ack } from "@game/shared";
import { check, Fault, Limits, configure } from "./rules";
import { Room, type Send } from "./room";
import {
  MemoryRoomRepository,
  Serial,
  type RoomRepository,
} from "./repository";
export const log = pino({ level: process.env.LOG_LEVEL || "info" });
export function createApp(repo: RoomRepository = new MemoryRoomRepository()) {
  const app = express(),
    http = createServer(app),
    serial = new Serial(),
    codes = new Set<string>(),
    ips = new Map<string, Limits>();
  const origins = (
    process.env.ORIGINS ||
    process.env.RENDER_EXTERNAL_URL ||
    "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000"
  )
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""));
  if (process.env.RENDER_EXTERNAL_URL)
    origins.push(new URL(process.env.RENDER_EXTERNAL_URL).origin);
  const io = new Server(http, {
    maxHttpBufferSize: 65536,
    cors: { origin: origins },
    allowRequest: (req, done) =>
      done(null, !req.headers.origin || origins.includes(req.headers.origin)),
  });
  app.disable("x-powered-by");
  app.get("/health", (_, res) => res.json({ ok: true, rooms: codes.size }));
  const dist = fileURLToPath(new URL("../../web/dist/", import.meta.url));
  app.use(express.static(dist));
  app.get("/room/:code", (_, res) => res.sendFile(dist + "index.html"));
  const send: Send = (target, key, value) =>
    io.to(target).emit(key, events[key].parse(value));
  async function save(r: Room) {
    if (r.seats.size) await repo.save(r);
    else {
      codes.delete(r.code);
      await repo.delete(r.code);
    }
  }
  const timer = setInterval(() => {
    for (const code of codes)
      void serial
        .run(code, async () => {
          const r = await repo.get(code);
          if (r) {
            r.tick();
            await save(r);
          }
        })
        .catch((err) => log.error({ err }, "timer"));
  }, 150);
  const cleanup = setInterval(() => {
    for (const [ip, bucket] of ips)
      if (
        [...bucket.buckets.values()].every((times) =>
          times.every((time) => Date.now() - time >= 60000),
        )
      )
        ips.delete(ip);
  }, 60000);
  io.on("connection", (socket) => {
    let code = "",
      id = "";
    const address = socket.handshake.address;
    function getLimits() {
      const limits = ips.get(address) ?? new Limits();
      ips.set(address, limits);
      return limits;
    }
    const client = new Limits();
    async function dispatch(key: keyof Input, data: Input[keyof Input]) {
      if (key === "clock:sync") return;
      if (
        key === "room:create" ||
        key === "room:resume" ||
        key === "room:join"
      ) {
        check(!code, "ALREADY_JOINED", "Leave your current room first");
        const create = key === "room:create";
        getLimits().take(
          create ? "create" : "join",
          create ? Number(process.env.CREATE_LIMIT || 5) : 60,
          60000,
        );
        let next = "code" in data ? data.code : "";
        if (create) {
          const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
          do {
            next = Array.from(
              { length: 6 },
              () => alphabet[randomInt(alphabet.length)],
            ).join("");
          } while (codes.has(next));
        }
        await serial.run(next, async () => {
          const r =
            create && "settings" in data
              ? new Room(next, configure(data.settings), send)
              : await repo.get(next);
          check(
            r && ("name" in data || "token" in data),
            "ROOM_NOT_FOUND",
            "Room not found",
          );
          r.tick();
          check(create || r.seats.size, "ROOM_NOT_FOUND", "Room expired");
          check(socket.connected, "SESSION_EXPIRED", "Disconnected");
          // A reconnect may beat the old transport's disconnect timeout.
          // Authenticate and rotate first. A stale disconnect is ignored below.
          const previous =
            "token" in data
              ? [...r.seats.values()].find((s) => s.token === data.token)
                  ?.socket
              : undefined;
          id = r.join(socket.id, data);
          if (previous && previous !== socket.id) {
            send(previous, "session:replaced", {});
            io.sockets.sockets.get(previous)?.disconnect(true);
          }
          code = next;
          codes.add(code);
          await socket.join(code);
          await save(r);
        });
        return;
      }
      check(code, "SESSION_EXPIRED", "Join a room first");
      await serial.run(code, async () => {
        const r = await repo.get(code);
        r?.tick();
        const seat = r?.seats.get(id);
        check(
          r && seat && seat.socket === socket.id,
          "SESSION_EXPIRED",
          "Seat unavailable",
        );
        if (key === "room:leave") {
          await socket.leave(code);
          r.remove(id);
          code = "";
          id = "";
        } else {
          const kicked = r.handle(seat, key, data);
          if (kicked) io.sockets.sockets.get(kicked)?.disconnect(true);
        }
        await save(r);
      });
    }
    for (const key of Object.keys(commands) as (keyof Input)[]) {
      socket.on(key, (raw: unknown, ack?: Ack) => {
        void serial.run(socket.id, async () => {
          try {
            client.take("all", 180, 1000);
            const parsed = commands[key].safeParse(raw);
            check(parsed.success, "INVALID_PAYLOAD", "Check your input");
            await dispatch(key, parsed.data);
            if (typeof ack === "function")
              ack(result.parse({ ok: true, serverTime: Date.now() }));
          } catch (err) {
            if (!(err instanceof Fault))
              log.error({ err, key }, "command failed");
            const error =
              err instanceof Fault
                ? err
                : new Fault("INTERNAL", "Please try again");
            const response = events["server:error"].parse({
              ok: false,
              code: error.code,
              message: error.message,
            });
            if (typeof ack === "function") ack(response);
            else socket.emit("server:error", response);
          }
        });
      });
    }
    socket.on("disconnect", () => {
      void serial
        .run(socket.id, async () => {
          if (code)
            await serial.run(code, async () => {
              const r = await repo.get(code);
              if (r?.seats.get(id)?.socket === socket.id) {
                r.remove(id, true);
                await save(r);
              }
            });
        })
        .catch((err) => log.error({ err }, "disconnect"));
    });
  });
  return {
    http,
    io,
    close: async () => {
      clearInterval(timer);
      clearInterval(cleanup);
      await io.close();
    },
  };
}
