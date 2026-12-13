import { test, expect } from "vitest";
import { categories, defaults, settings, events } from "@game/shared";
import { Room } from "../src/room";
import { normalize, wordPool, choices, sanitize } from "../src/rules";
import { animals } from "../src/dictionaries/common";
import { indianNames } from "../src/dictionaries/names";

test("Indian nicknames are unique and available as complete answers", () => {
  const nicknames = indianNames.filter((word) => word.includes(" "));
  const pool = wordPool({ ...defaults, category: "Indian names" });
  expect(nicknames.length).toBeGreaterThanOrEqual(80);
  expect(new Set(nicknames.map(normalize)).size).toBe(nicknames.length);
  for (const name of nicknames) expect(pool.get(normalize(name))).toBe(name);
});
for (const category of categories) {
  test(
    category + " supports 120 turns per language without repeating an answer",
    () => {
      for (const language of ["English", "Spanish", "Hindi"] as const) {
        const config = {
          ...defaults,
          category,
          language,
          custom: ["Otherdomain"],
          rounds: 10,
          maxPlayers: 12,
        };
        const pool = wordPool(config);
        expect(pool.size).toBeGreaterThanOrEqual(122);
        expect(pool.has("otherdomain")).toBe(category === "Mixed");
        for (const word of pool.values())
          expect(sanitize(word, 32)).toEqual(word);
        const room = new Room("ABCDEF", config, () => {});
        for (let i = 0; i < 12; i++)
          room.join("socket" + i, { name: "Player " + i });
        const used = new Set<string>();
        for (let i = 0; i < 120; i++) {
          room.next();
          expect(room.round).toBe(1 + Math.floor(i / 12));
          const options = events["word:options"].parse({
            turnId: room.turnId,
            choices: room.options,
          }).choices;
          const keys = options.map((c) => normalize(c.word));
          expect(new Set(keys).size).toBe(3);
          for (const key of keys) {
            expect(pool.has(key)).toBe(true);
            expect(used.has(key)).toBe(false);
          }
          if (i % 2) {
            room.deadline = 1;
            room.tick();
          } else room.draw(options[1].choiceId);
          used.add(normalize(room.secret));
          room.end("Time is up");
        }
        room.next();
        expect(used.size).toBe(120);
        expect(room.phase).toBe("finished");
        room.reset();
        expect(room.used.size).toBe(0);
      }
    },
    15000,
  );
}
test("only selected answers leave the pool and variants collapse", () => {
  const s = settings.parse({
    ...defaults,
    category: "Animals",
    custom: ["Pencil"],
  });
  const used = new Set(animals.English.slice(3).map(normalize));
  const pick = choices(s, used);
  expect(new Set(pick.map((c) => c.word))).toEqual(
    new Set(animals.English.slice(0, 3)),
  );
  expect(
    choices(s, used).every((c) => pick.some((p) => p.word === c.word)),
  ).toBe(true);
  const pool = wordPool({
    ...defaults,
    custom: ["White cat", "white-cat", "WHITECAT"],
  });
  expect(
    [...pool.values()].filter((w) => normalize(w) === "whitecat"),
  ).toHaveLength(1);
  expect(settings.safeParse({ ...defaults, category: "bogus" }).success).toBe(
    false,
  );
});
test("everyone chats across phases, only eligible guesses score and solutions stay private", () => {
  const room = new Room("ABCDEF", defaults, () => {});
  const [artist, first, last] = ["A", "B", "C"].map((name) =>
    room.seats.get(room.join(name, { name }))!,
  );
  room.say(last, "Ready");
  room.next();
  room.say(artist, "Here we go");
  expect(() => room.say(artist, room.options[0].word)).toThrow();
  room.draw(room.options[0].choiceId);
  room.say(artist, "Look at the shape");
  expect(() => room.say(artist, room.secret)).toThrow();
  expect(artist.player.score).toBe(0);
  room.say(first, room.secret);
  room.say(first, "Nice one");
  const score = first.player.score;
  expect(() => room.say(first, room.secret)).toThrow();
  expect(first.player.score).toBe(score);
  expect(artist.player.score).toBe(100);
  const answer = room.secret;
  room.say(last, answer);
  room.say(last, "Well played");
  room.next();
  expect(room.chat.map((m) => m.message)).toEqual([
    "Ready",
    "Here we go",
    "Look at the shape",
    "guessed the word",
    "Nice one",
    "guessed the word",
    "Well played",
  ]);
  room.paused = true;
  room.say(last, "Still here");
  expect(room.chat.at(-1)?.message).toBe("Still here");
});
