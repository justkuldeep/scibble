import { test, expect, afterEach } from "vitest";
import { io, type Socket } from "socket.io-client";
import {
  defaults,
  ink,
  events,
  result,
  commands,
  type Input,
  type Output,
  type State,
  type Segment,
} from "@game/shared";
import { score, hint, nextDrawer, order, configure } from "../src/rules";
import { createApp } from "../src/app";
import { Room } from "../src/room";
test("only a missed timeout reveals the answer, including on sync", () => {
  const states: State[] = [];
  const room = new Room("ABCDEF", defaults, (_, key, data) => {
    const value = events[key].parse(data);
    if ("phase" in value) states.push(value);
  });
  const [, first, last] = ["A", "B", "C"].map((name) =>
    room.seats.get(room.join(name, { name }))!,
  );
  room.next();
  room.draw(room.options[0].choiceId);
  const word = room.secret;
  room.say(first, word);
  expect(states.every((s) => s.revealedWord === null)).toBe(true);
  room.deadline = 1;
  room.tick();
  expect(states.at(-1)?.revealedWord).toBe(word);
  room.sync(last);
  expect(states.at(-1)?.revealedWord).toBe(word);
  room.next();
  expect(states.at(-1)?.revealedWord).toBeNull();
  room.draw(room.options[0].choiceId);
  room.end("Drawer left");
  expect(states.at(-1)?.revealedWord).toBeNull();
});
test("snapshot all tied winners only at match end and clear on reset", () => {
  const room = new Room("ABCDEF", defaults, () => {});
  for (const name of ["A", "B", "C"]) room.join(name, { name });
  room.players[0].score = room.players[2].score = 300;
  room.round = room.settings.rounds;
  expect(room.result).toBeNull();
  room.next();
  expect(room.result?.names).toEqual(["A", "C"]);
  room.reset();
  expect(room.result).toBeNull();
});
test("scoring bounds and speed", () =>
  expect([0, 25, 50, 75, 100].map((n) => score(n, 100))).toEqual([
    100, 200, 300, 400, 500,
  ]));
test("the King keeps a tie and a reserved seat, then passes the crown on departure", () => {
  const room = new Room("ABCDEF", defaults, () => {});
  const [a, b, c] = ["A", "B", "C"].map((n) => room.join(n, { name: n }));
  room.next();
  room.draw(room.options[0].choiceId);
  expect(room.king).toBeNull();
  for (const id of [c, b]) {
    room.deadline = Date.now() + room.duration + 100;
    room.handle(room.seats.get(id)!, "chat:send", { message: room.secret });
    expect(room.king).toBe(c);
  }
  expect(room.seats.get(b)!.player.score).toBe(room.seats.get(c)!.player.score);
  room.remove(c, true);
  expect(room.king).toBe(c);
  room.remove(c);
  expect(room.king).toBe(b);
  expect(room.host).toBe(a);
  room.reset();
  expect(room.king).toBeNull();
});
test("hints preserve punctuation and grapheme clusters", () => {
  expect(hint("a-bcde", [0, 2, 3, 4, 5], 3)).toBe("a-b___");
  expect(hint("मछली", order("मछली"), 0)).toBe("___");
  expect(() => configure({ ...defaults, custom: ["< >"] })).toThrow();
});
test("turn order skips disconnected seats, expires credentials and migrates host", () => {
  const room = new Room("ABCDEF", defaults, () => {});
  const ids = ["A", "B", "C"].map((n) => room.join(n, { name: n }));
  room.remove(ids[0], true);
  expect(room.host).toBe(ids[1]);
  const queue = ids.slice();
  expect(nextDrawer(queue, room.players)).toBe(ids[1]);
  expect(nextDrawer(queue, room.players)).toBe(ids[2]);
  expect(nextDrawer(queue, room.players)).toBeNull();
  room.seats.get(ids[0])!.expires = 1;
  room.tick();
  expect(room.seats.size).toBe(2);
  room.next();
  room.deadline = 1;
  room.tick();
  expect(room.phase).toBe("draw");
  room.deadline = 1;
  room.tick();
  expect(room.phase).toBe("end");
});
const clients: Socket[] = [];
let app: ReturnType<typeof createApp>;
afterEach(async () => {
  clients.forEach((c) => c.disconnect());
  if (app) await app.close();
});
test("three players complete a full round, resume and replay", async () => {
  app = createApp();
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const address = app.http.address();
  if (!address || typeof address === "string") throw Error();
  const connect = () => {
    const socket = io("http://127.0.0.1:" + address.port, {
      transports: ["websocket"],
    });
    clients.push(socket);
    const received: Partial<Output> = {};
    const states: State[] = [];
    socket.onAny((k: keyof Output, data: unknown) => {
      const parsed = events[k].parse(data);
      Object.assign(received, { [k]: parsed });
      if ("phase" in parsed) states.push(parsed);
    });
    return {
      socket,
      received,
      states,
      send: async <K extends keyof Input>(k: K, p: Input[K]) =>
        result.parse(
          await socket.timeout(2000).emitWithAck(k, commands[k].parse(p)),
        ),
    };
  };
  const a = connect(),
    b = connect(),
    c = connect(),
    all = [a, b, c];
  await a.send("room:create", { name: "A", settings: defaults });
  const code = a.received["session:ready"]!.code;
  await b.send("room:join", { name: "B", code });
  await c.send("room:join", { name: "C", code });
  expect((await b.send("game:start", {})).ok).toBe(false);
  await a.send("game:start", {});
  for (let i = 0; i < 3; i++) {
    const d = all[i],
      others = all.filter((x) => x !== d);
    await expect
      .poll(() => d.received["word:options"], { timeout: 6500 })
      .toBeTruthy();
    const { turnId, choices } = d.received["word:options"]!;
    const { choiceId, word } = choices[0];
    expect((await d.send("word:choose", { turnId, choiceId })).ok).toBe(true);
    const seg: Segment = {
      strokeId: crypto.randomUUID(),
      points: [[5, 4]],
      color: ink[0],
      width: 8,
      end: true,
      tool: "brush",
    };
    const payload = { turnId, batchId: crypto.randomUUID(), segments: [seg] };
    expect((await others[0].send("canvas:batch", payload)).ok).toBe(false);
    expect((await d.send("canvas:batch", payload)).ok).toBe(true);
    for (const g of others) {
      expect(g.received["word:secret"]?.turnId).not.toBe(turnId);
      expect(g.received["word:options"]?.turnId).not.toBe(turnId);
      expect(
        (await g.send("chat:send", { message: word.toUpperCase() })).ok,
      ).toBe(true);
      expect(g.received["chat:message"]).toBeUndefined();
      expect(JSON.stringify(g.states)).not.toContain('"' + word + '"');
    }
    await expect.poll(() => d.received["turn:ended"]?.turnId).toBe(turnId);
    expect(d.received["turn:ended"]!.players[i].earned).toBe(200);
    if (i === 0) {
      const session = c.received["session:ready"]!;
      c.socket.disconnect();
      await expect
        .poll(() => a.states.at(-1)?.players[2].connected)
        .toBe(false);
      const back = connect();
      all[2] = back;
      expect(
        (await back.send("room:resume", { code, token: session.token })).ok,
      ).toBe(true);
      expect(back.received["canvas:replay"]!.segments).toEqual([seg]);
      expect(back.states.at(-1)!.players[2].score).toBeGreaterThan(0);
    }
  }
  await expect.poll(() => a.states.at(-1)?.round, { timeout: 6500 }).toBe(2);
}, 25000);
