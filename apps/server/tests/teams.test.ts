import { expect, test } from "vitest";
import { commands, defaults, settings } from "@game/shared";
import { Room } from "../src/room";
import { configure } from "../src/rules";

function setup(count = 6) {
  const events: unknown[] = [];
  const room = new Room(
    "ABCDEF",
    { ...defaults, teamCount: 3, rounds: 2 },
    (target, key, data) => {
      if (key === "reaction:show") events.push({ target, data });
    },
  );
  const seats = ["Ann", "Bob", "Cam", "Dan", "Ed", "Finn"]
    .slice(0, count)
    .map((name) => room.seats.get(room.join(name, { name }))!);
  return { room, seats, events };
}
test("team battle requires valid capacity and at least one online player per team", () => {
  for (const teamCount of [1, 7])
    expect(settings.safeParse({ ...defaults, teamCount }).success).toBe(false);
  expect(() =>
    configure({ ...defaults, teamCount: 3, maxPlayers: 2 }),
  ).toThrow();
  const { room, seats } = setup(2);
  expect(() => room.handle(seats[0], "game:start", {})).toThrow();
});
test("team totals include both roles through two rounds and reset for a rematch", () => {
  const { room, seats } = setup();
  room.handle(seats[0], "game:start", {});
  expect(room.players.map((p) => p.team)).toEqual([0, 1, 2, 0, 1, 2]);
  for (let i = 0; i < 12; i++) {
    room.draw(room.options[0].choiceId);
    if (i < 3)
      room.say(room.artist === seats[0] ? seats[3] : seats[0], room.secret);
    room.deadline = 1;
    room.tick();
    room.deadline = 1;
    room.tick();
  }
  expect(room.teamScores).toEqual(
    [0, 1, 2].map((i) =>
      room.players
        .filter((p) => p.team === i)
        .reduce((sum, p) => sum + p.score, 0),
    ),
  );
  expect(room.teamScores.slice(1)).toEqual([100, 100]);
  expect(room.result?.names).toEqual(["Team Foxes"]);
  room.handle(seats[0], "game:return", {});
  expect(room.teamScores).toEqual([0, 0, 0]);
});
test("reconnecting preserves team and points, new players fill the smallest team", () => {
  const { room, seats } = setup();
  const second = seats[1];
  room.handle(seats[0], "game:start", {});
  room.draw(room.options[0].choiceId);
  room.say(second, room.secret);
  const score = second.player.score;
  expect(score).toBeGreaterThan(0);
  room.remove(second.player.id, true);
  const id = room.join("new", { token: second.token });
  expect(room.seats.get(id)?.player).toMatchObject({ score, team: 1 });
  room.remove(id);
  const late = room.join("late", { name: "Late" });
  expect(room.seats.get(late)?.player.team).toBe(1);
  expect(room.teamScores[1]).toBe(score);
});
test("reactions are temporary, rate limited and attributed by the server", () => {
  const { room, seats, events } = setup();
  room.handle(seats[0], "game:start", {});
  const data = { turnId: room.turnId, reaction: "Love" } as const;
  expect(
    commands["reaction:send"].safeParse({ ...data, name: "fake" }).success,
  ).toBe(false);
  expect(
    commands["reaction:send"].safeParse({ ...data, reaction: "fake" }).success,
  ).toBe(false);
  expect(() =>
    room.handle(seats[1], "reaction:send", { ...data, turnId: "old" }),
  ).toThrow();
  for (let i = 0; i < 4; i++) room.handle(seats[1], "reaction:send", data);
  expect(() => room.handle(seats[1], "reaction:send", data)).toThrow();
  expect(events).toHaveLength(4);
  expect(events[0]).toEqual({
    target: room.code,
    data: { ...data, playerId: seats[1].player.id, name: "Bob" },
  });
  expect(room.chat).toHaveLength(0);
});
