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
test("first correct guess ends the turn, rotates teams and drawers, and scores only once", () => {
  const { room, seats } = setup();
  room.handle(seats[0], "game:start", {});
  expect(room.players.map((p) => p.team)).toEqual([0, 1, 2, 0, 1, 2]);
  for (let i = 0; i < 6; i++) {
    expect(room.artist).toBe(seats[i]);
    expect(room.round).toBe(i < 3 ? 1 : 2);
    room.draw(room.options[0].choiceId);
    if (i < 3) {
      const first = i === 0 ? seats[3] : seats[0];
      room.say(first, room.secret);
      expect(room.phase).toBe("end");
      expect(room.reason).toMatch(/^Foxes \+\d+$/);
      const saved = [...room.teamScores];
      room.say(seats[4], room.secret);
      expect(room.chat).toHaveLength(i + 1);
      expect(room.teamScores).toEqual(saved);
      expect(room.artist?.player.earned).toBe(0);
    } else {
      room.deadline = 1;
      room.tick();
    }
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
  expect(room.teamScores.slice(1)).toEqual([0, 0]);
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

test("lobby team moves enforce permissions, empty teams and frozen game lineups", () => {
  const {
    room,
    seats: [host, bob, cam, dan],
  } = setup(4);
  const move = (sender: typeof host, target: typeof host, team: number) =>
    room.handle(sender, "team:move", { playerId: target.player.id, team });
  expect(
    commands["team:move"].safeParse({ playerId: bob.player.id, team: -1 })
      .success,
  ).toBe(false);
  expect(() => move(bob, cam, 1)).toThrow("only move yourself");
  expect(() => move(host, bob, 3)).toThrow("Team unavailable");
  move(bob, bob, 0);
  expect(bob.player.team).toBe(0);
  expect(() => room.handle(host, "game:start", {})).toThrow("connected player");
  move(host, dan, 1);
  room.remove(bob.player.id, true);
  room.join("back", { token: bob.token });
  room.handle(host, "room:configure", {
    settings: { ...room.settings, seconds: 60 },
  });
  room.handle(host, "game:start", {});
  expect(room.players.map((p) => p.team)).toEqual([0, 0, 2, 1]);
  expect(() => move(host, bob, 1)).toThrow("locked");
  expect(() => move(cam, cam, 1)).toThrow("locked");
});
test("a change in team count redistributes seats and Classic clears assignments", () => {
  const {
    room,
    seats: [host],
  } = setup(4);
  room.handle(host, "room:configure", {
    settings: { ...room.settings, teamCount: 2 },
  });
  expect(room.players.map((p) => p.team)).toEqual([0, 1, 0, 1]);
  room.handle(host, "room:configure", {
    settings: { ...room.settings, teamCount: 0 },
  });
  expect(room.players.every((p) => p.team === null)).toBe(true);
  expect(() =>
    room.handle(host, "team:move", { playerId: host.player.id, team: 0 }),
  ).toThrow();
});

test("two-team ties retain both names in the final result", () => {
  const { room, seats } = setup(4);
  room.handle(seats[0], "room:configure", {
    settings: { ...room.settings, teamCount: 2 },
  });
  room.handle(seats[0], "game:start", {});
  for (let i = 0; i < 4; i++) {
    room.draw(room.options[0].choiceId);
    room.deadline = 1;
    room.tick();
    room.deadline = 1;
    room.tick();
  }
  expect(room.result?.names).toEqual(["Team OG's", "Team Newbies"]);
});
