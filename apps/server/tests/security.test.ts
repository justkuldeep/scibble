import { expect, test } from "vitest";
import { commands, defaults, ink, type Output } from "@game/shared";
import { Room } from "../src/room";
import { isCloseGuess, normalize, sanitize } from "../src/rules";
function setup() {
  const sent: {
    target: string;
    key: keyof Output;
    data: Output[keyof Output];
  }[] = [];
  const room = new Room(
    "ABCDEF",
    { ...defaults, custom: ["privateword"] },
    (target, key, data) => {
      sent.push({ target, key, data });
    },
  );
  const [host, second, third] = ["host", "second", "third"].map((n) =>
    room.seats.get(room.join(n, { name: n }))!,
  );
  return { room, host, second, third, sent };
}
test.each([
  ["Kite", "kite"],
  ["siTe", "site"],
  ["site", "siTe"],
])("answer %s accepts %s as an exact guess", (answer, guess) => {
  const { room, second, sent } = setup();
  room.next();
  room.options[0].word = answer;
  room.draw(room.options[0].choiceId);
  sent.length = 0;
  room.say(second, guess);
  expect(second.player.guessed).toBe(true);
  expect(second.player.score).toBeGreaterThan(0);
  expect(sent.map((event) => event.key)).toEqual([
    "guess:correct",
    "word:secret",
  ]);
  expect(sent[1]).toEqual({
    key: "word:secret",
    target: second.socket,
    data: { turnId: room.turnId, word: answer },
  });
});
test("the letter count follows hint slots and only solvers recover the answer", () => {
  const { room, second, third, sent } = setup();
  room.next();
  const word = "मछली - Kite";
  room.options[0].word = word;
  room.draw(room.options[0].choiceId);
  room.say(second, word);
  sent.length = 0;
  room.sync(second);
  room.sync(third);
  expect(
    sent.filter((e) => e.key === "word:secret").map((e) => e.target),
  ).toEqual([second.socket]);
  expect(
    sent.find((e) => e.target === third.socket && e.key === "sync:state")?.data,
  ).toMatchObject({ letterCount: 7, hint: "___ - ____", revealedWord: null });
  room.say(third, word);
  room.next();
  sent.length = 0;
  room.sync(third);
  expect(sent.some((e) => e.key === "word:secret")).toBe(false);
});
test("close guesses allow exactly one edit using the game's normalization", () => {
  for (const guess of ["Cite", "kites", "kit", "kte", "ikte", "Kiet!", "ite"]) {
    expect(isCloseGuess(normalize(guess), "kite")).toBe(true);
  }
  for (const guess of ["", "KITE!", "coat", "kittens", "kitess"]) {
    expect(isCloseGuess(normalize(guess), "kite")).toBe(false);
  }
  expect(isCloseGuess("मछला", "मछली")).toBe(true);
  expect(isCloseGuess(normalize("White bat"), normalize("White cat"))).toBe(
    true,
  );
});
test("close feedback is private, leaves scores untouched and permits a correct retry", () => {
  const { room, host, second, sent } = setup();
  room.next();
  room.options[0].word = "Kite";
  room.draw(room.options[0].choiceId);
  sent.length = 0;
  room.say(second, "Cite");
  expect(sent).toEqual([
    {
      target: second.socket,
      key: "guess:close",
      data: { turnId: room.turnId, guess: "Cite" },
    },
  ]);
  expect(room.chat).toHaveLength(0);
  expect(second.player).toMatchObject({ guessed: false, score: 0 });
  expect(host.player.score).toBe(0);
  room.say(second, "KITE!");
  expect(second.player.guessed).toBe(true);
  expect(host.player.score).toBe(100);
  room.say(host, "Cite");
  room.say(second, "Cite");
  expect(sent.filter((event) => event.key === "guess:close")).toHaveLength(1);
  expect(room.chat.slice(-2).every((m) => m.message === "Cite")).toBe(true);
});
test("vote requires a majority, duplicate votes do not count, kicked credentials fail", () => {
  const { room, host, second, third } = setup();
  const target = { playerId: host.player.id };
  expect(() => room.handle(second, "room:kick", target)).toThrow();
  room.handle(second, "room:vote-kick", target);
  room.handle(second, "room:vote-kick", target);
  expect(room.host).toBe(host.player.id);
  room.handle(third, "room:vote-kick", target);
  expect(room.host).toBe(second.player.id);
  expect(() => room.join("old", { token: host.token })).toThrow();
  room.handle(second, "room:kick", { playerId: third.player.id });
  expect(room.seats.size).toBe(1);
});
test("mid-turn join gets public projection and replay, no options or custom list", () => {
  const { room, sent, host } = setup();
  room.next();
  room.draw(room.options[0].choiceId);
  const segment = {
    tool: "brush" as const,
    strokeId: crypto.randomUUID(),
    color: ink[0],
    width: 12,
    points: [[100, 200] as [number, number]],
    end: true,
  };
  const batch = {
    turnId: room.turnId,
    batchId: crypto.randomUUID(),
    segments: [segment],
  };
  room.handle(host, "canvas:batch", batch);
  room.handle(host, "canvas:batch", batch);
  expect(room.history).toHaveLength(1);
  const late = room.join("late", { name: "New" });
  const packets = sent.filter(
    (p) => p.target === "late" || p.target === room.code,
  );
  expect(JSON.stringify(packets)).not.toContain('"privateword"');
  expect(packets.some((p) => p.key.startsWith("word:"))).toBe(false);
  expect(packets.at(-1)?.data).toMatchObject({ segments: [segment] });
  expect(room.queue).not.toContain(late);
  room.handle(host, "canvas:undo", { turnId: room.turnId });
  expect(room.history).toHaveLength(0);
  expect(() =>
    room.handle(host, "canvas:batch", {
      ...batch,
      turnId: crypto.randomUUID(),
    }),
  ).toThrow();
});
test("rejects excessive payloads, malformed moves and chat bursts", () => {
  const { room, second } = setup();
  expect(sanitize(" A<>\u0000 ", 20)).toBe("A");
  expect(
    commands["chat:send"].safeParse({ message: "x".repeat(161) }).success,
  ).toBe(false);
  expect(
    commands["canvas:batch"].safeParse({
      turnId: room.turnId,
      batchId: crypto.randomUUID(),
      segments: [
        {
          tool: "brush",
          strokeId: crypto.randomUUID(),
          color: ink[0],
          width: 10,
          points: Array(129).fill([0, 0]),
          end: true,
        },
      ],
    }).success,
  ).toBe(false);
  for (let i = 0; i < 5; i++) room.say(second, "hello");
  expect(() => room.say(second, "hello")).toThrow(/Slow/);
});
test("a full room reserves a lost seat for the token holder, not a duplicate name", () => {
  const { room, second } = setup();
  room.settings = { ...room.settings, maxPlayers: 3 };
  const id = second.player.id;
  second.player.score = 230;
  const original = second.token;
  expect(room.join("fast", { token: original })).toBe(id);
  expect(() => room.join("old", { token: original })).toThrow();
  room.remove(id, true);
  expect(() => room.join("stranger", { name: "SECOND" })).toThrow(
    /original browser/,
  );
  expect(room.join("new", { token: second.token })).toBe(id);
  expect(room.seats.get(id)?.player.score).toBe(230);
  expect(room.seats.size).toBe(3);
  room.remove(id, true);
  second.expires = 1;
  room.tick();
  expect(room.join("fresh", { name: "second" })).not.toBe(id);
});
test("paused game resumes and rotates credentials", () => {
  const { room, second, third } = setup();
  room.next();
  room.remove(third.player.id);
  room.remove(second.player.id, true);
  expect(room.paused).toBe(true);
  const token = second.token;
  room.join("new", { token });
  expect(second.token).not.toBe(token);
  expect(room.paused).toBe(false);
});
