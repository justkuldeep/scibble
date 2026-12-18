import { io } from "socket.io-client";
import { create } from "zustand";
import {
  commands,
  events,
  result,
  type Input,
  type Output,
  type State,
  type Choices,
  type Settings,
} from "@game/shared";
import { board } from "./renderer";
import { play, roomSound } from "./sound";
type Store = {
  room?: State;
  closeGuess?: string;
  id: string;
  connected: boolean;
  secret: string;
  options: Choices;
  error: string;
  offset: number;
  theme: "light" | "dark";
  custom?: Settings["custom"];
};
export const useGame = create<Store>(() => ({
  id: "",
  connected: false,
  secret: "",
  options: [],
  error: "",
  offset: 0,
  theme: localStorage.theme === "light" ? "light" : "dark",
}));
const { getState: get, setState: set } = useGame;
export function setTheme(theme: Store["theme"]) {
  localStorage.theme = theme;
  set({ theme });
}
const server = import.meta.env.VITE_SERVER_URL?.trim() || location.origin;
const socket = io(server, { autoConnect: false });
function stored(key: string, storage: Storage = sessionStorage): unknown {
  try {
    return JSON.parse(storage.getItem(key) ?? "null");
  } catch {
    return null;
  }
}
type Session = Output["session:ready"];
const seatKey = (code: string, name: string) =>
  JSON.stringify([
    "scibble",
    server,
    code,
    name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase(),
  ]);
function currentSession() {
  const parsed = events["session:ready"].safeParse(stored("session"));
  return parsed.success ? parsed.data : undefined;
}
export function savedSeat(code: string, name: string) {
  const key = seatKey(code, name);
  const parsed = events["session:ready"].safeParse(stored(key, localStorage));
  if (
    parsed.success &&
    parsed.data.code === code &&
    parsed.data.name &&
    seatKey(code, parsed.data.name) === key
  )
    return parsed.data;
}
function forget(session: Session) {
  if (
    session.name &&
    savedSeat(session.code, session.name)?.token === session.token
  )
    localStorage.removeItem(seatKey(session.code, session.name));
}
export async function joinRoom(code: string, name: string, avatar: number) {
  const saved = savedSeat(code, name);
  if (saved)
    return send("room:resume", { code, token: saved.token, avatar }, saved);
  return send("room:join", { name, code, avatar });
}
let errorTimer: number;
export function warn(error: string) {
  set({ error });
  clearTimeout(errorTimer);
  errorTimer = window.setTimeout(() => set({ error: "" }), 3500);
}
export async function send<K extends keyof Input>(
  key: K,
  payload: Input[K],
  retrySeat?: Session,
): Promise<boolean> {
  const request = commands[key].safeParse(payload);
  if (!request.success) {
    warn("Check your input");
    return false;
  }
  if (!socket.connected) {
    warn("Waiting for connection");
    return false;
  }
  if (key === "chat:send" && get().closeGuess) set({ closeGuess: undefined });
  try {
    const reply = result.parse(
      await socket.timeout(6000).emitWithAck(key, request.data),
    );
    if (!reply.ok) {
      if (
        key === "room:resume" &&
        (reply.code === "SESSION_EXPIRED" || reply.code === "ROOM_NOT_FOUND")
      ) {
        if (retrySeat) forget(retrySeat);
        reset(true);
        if (reply.code === "SESSION_EXPIRED" && retrySeat?.name) {
          return send("room:join", {
            code: retrySeat.code,
            name: retrySeat.name,
            avatar: "avatar" in payload ? payload.avatar : undefined,
          });
        }
      }
      warn(reply.message);
      if (key.startsWith("canvas:"))
        void send("sync:request", { lastSequence: board.seq });
      return false;
    }
    if (key === "room:leave") reset();
    if (
      key === "room:configure" &&
      "settings" in payload &&
      !("keepCustom" in payload && payload.keepCustom)
    ) {
      set({ custom: payload.settings.custom });
      sessionStorage.custom = JSON.stringify(payload.settings.custom);
    }
    return true;
  } catch {
    if (socket.connected) {
      socket.disconnect();
      socket.connect();
    }
    return false;
  }
}
function reset(keepLink = false) {
  const old = currentSession();
  if (old) forget(old);
  sessionStorage.removeItem("session");
  sessionStorage.removeItem("custom");
  if (!keepLink) history.replaceState({}, "", "/");
  set({ room: undefined, id: "", secret: "", options: [], custom: undefined });
  board.reset("");
}
for (const k of Object.keys(events) as (keyof Output)[]) {
  socket.on(k, (raw: unknown) => {
    const parsed = events[k].safeParse(raw);
    if (!parsed.success) {
      warn("Unexpected server response");
      return;
    }
    const data = parsed.data;
    if ("phase" in data) {
      roomSound(k, get().room, data);
      const changed = data.turnId !== get().room?.turnId;
      if (changed) board.reset(data.turnId);
      set({
        room: data,
        closeGuess:
          !changed &&
          data.phase === "draw" &&
          !data.paused &&
          !data.players.find((p) => p.id === get().id)?.guessed
            ? get().closeGuess
            : undefined,
        options: data.phase === "pick" && !changed ? get().options : [],
        secret:
          !changed && (data.phase === "draw" || data.phase === "end")
            ? get().secret
            : "",
        offset: data.serverTime - Date.now(),
      });
    } else if ("token" in data) {
      sessionStorage.session = JSON.stringify(data);
      if (data.name) {
        localStorage.setItem(
          seatKey(data.code, data.name),
          JSON.stringify(data),
        );
      }
      history.replaceState({}, "", "/room/" + data.code);
      set({ id: data.playerId, custom: (stored("custom") ?? []) as string[] });
    } else if ("sequence" in data) {
      if (!board.receive(data))
        void send("sync:request", { lastSequence: board.seq });
    } else if ("reaction" in data) {
      if (get().room?.turnId === data.turnId) {
        showReaction(data);
        play("reaction");
      }
    } else if ("guess" in data) {
      if (get().room?.turnId === data.turnId) {
        play("close");
        set({ closeGuess: data.guess.toLowerCase() });
      }
    } else if ("choices" in data) set({ options: data.choices });
    else if ("word" in data) {
      if (get().room?.turnId === data.turnId) set({ secret: data.word });
    } else if ("success" in data) {
      const room = get().room;
      if (room)
        set({ room: { ...room, chat: [...room.chat, data].slice(-80) } });
    } else if ("message" in data) warn(data.message);
    else if (k === "session:replaced") {
      reset();
      warn("Your seat moved to another tab");
    } else if (k === "room:kicked") {
      reset();
      warn("You were removed from the room");
    }
  });
}
socket.on("disconnect", (reason) => {
  set({ connected: false });
  if (reason === "io server disconnect") socket.connect();
});
socket.on("connect", () => {
  const session = currentSession();
  if (session && location.pathname === "/room/" + session.code) {
    void send("room:resume", {
      code: session.code,
      token: session.token,
    }).finally(() => set({ connected: socket.connected }));
  } else set({ connected: true });
});
socket.connect();
type Pop = Output["reaction:show"] & { id: number };
export const usePops = create<{ items: Pop[] }>(() => ({ items: [] }));
let serial = 0;
export function showReaction(data: Output["reaction:show"]) {
  const id = ++serial;
  usePops.setState(({ items }) => ({
    items: [...items.slice(-4), { ...data, id }],
  }));
  window.setTimeout(
    () =>
      usePops.setState(({ items }) => ({
        items: items.filter((item) => item.id !== id),
      })),
    2200,
  );
}
