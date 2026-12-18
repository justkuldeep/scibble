import { z } from "zod";
export const ink = [
  "#1c1c1c",
  "#d3482c",
  "#e69f00",
  "#23795d",
  "#2861cd",
] as const;
const id = z.uuid(),
  code = z.string().regex(/^[A-Z2-9]{6}$/),
  num = z.int().nonnegative(),
  name = z.string().trim().min(1).max(20),
  word = z.string().min(2).max(32),
  empty = z.strictObject({}).transform((): { empty?: never } => ({}));
export const categories = [
  "Mixed",
  "Cars",
  "Animals",
  "Indian names",
  "Countries",
  "Movies",
  "Superheroes",
  "Celebrities",
  "Items",
] as const;
export const teamNames = [
  "Foxes",
  "Owls",
  "Lynx",
  "Bears",
  "Hawks",
  "Wolves",
] as const;
const duelNames = ["OG's", "Newbies"] as const;
export function teamName(count: number, index: number) {
  return (count === 2 ? duelNames : teamNames)[index];
}
export const reactions = ["Love", "Laugh", "Like", "Fire"] as const;
const reaction = z.enum(reactions);
export const defaults = {
  teamCount: 0,
  category: "Mixed",
  rounds: 3,
  seconds: 80,
  maxPlayers: 8,
  language: "English",
  custom: [],
} satisfies Settings;
export const settings = z.strictObject({
  teamCount: z
    .union([z.literal(0), z.int().min(2).max(teamNames.length)])
    .default(0),
  category: z.enum(categories).default("Mixed"),
  rounds: z.int().min(2).max(10),
  seconds: z.int().min(30).max(180),
  maxPlayers: z.int().min(2).max(12),
  language: z.enum(["English", "Hindi", "Spanish"]),
  custom: z.array(word).max(300),
});
export type Settings = z.infer<typeof settings>;
export const avatarId = z.int().min(0).max(14);
const player = z.strictObject({
  team: z
    .int()
    .min(0)
    .max(teamNames.length - 1)
    .nullable(),
  avatar: avatarId,
  id,
  name,
  score: num,
  earned: num,
  connected: z.boolean(),
  guessed: z.boolean(),
  votes: num,
});
export type Player = z.infer<typeof player>;
const turn = z.strictObject({ turnId: id }),
  target = z.strictObject({ playerId: id });
const segment = z.strictObject({
  strokeId: id,
  tool: z.enum(["brush", "eraser", "fill"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  width: z.int().min(1).max(64),
  points: z
    .array(z.tuple([z.int().min(0).max(1599), z.int().min(0).max(999)]))
    .min(1)
    .max(128),
  end: z.boolean(),
});
export type Segment = z.infer<typeof segment>;
const batch = turn
  .extend({ batchId: id, segments: z.array(segment).min(1).max(32) })
  .refine((b) => b.segments.reduce((n, s) => n + s.points.length, 0) <= 128);
const message = z.strictObject({
  id,
  name,
  message: z.string().max(160),
  success: z.boolean(),
});
export type Message = z.infer<typeof message>;
const token = z.string().length(64);
export const commands = {
  "room:create": z.strictObject({
    name,
    settings,
    avatar: avatarId.optional(),
  }),
  "room:join": z.strictObject({ code, name, avatar: avatarId.optional() }),
  "room:resume": z.strictObject({ code, token, avatar: avatarId.optional() }),
  "player:avatar": z.strictObject({ avatar: avatarId }),
  "team:move": target.extend({ team: num.max(teamNames.length - 1) }),
  "room:leave": empty,
  "room:configure": z.strictObject({
    settings,
    keepCustom: z.boolean().optional(),
  }),
  "room:kick": target,
  "room:vote-kick": target,
  "game:start": empty,
  "game:return": empty,
  "word:choose": turn.extend({ choiceId: id }),
  "chat:send": z.strictObject({ message: z.string().trim().min(1).max(160) }),
  "reaction:send": turn.extend({ reaction }),
  "canvas:batch": batch,
  "canvas:undo": turn,
  "canvas:clear": turn,
  "sync:request": z.strictObject({ lastSequence: num }),
  "clock:sync": z.strictObject({ clientTime: num }),
};
const state = z.strictObject({
  code,
  host: id,
  king: id.nullable(),
  players: z.array(player),
  teamScores: z.array(num).max(teamNames.length),
  settings: settings.omit({ custom: true }),
  customCount: num,
  phase: z.enum(["lobby", "pick", "draw", "end", "finished"]),
  round: num,
  turnId: id,
  drawer: id.nullable(),
  deadline: num,
  serverTime: num,
  paused: z.boolean(),
  hint: z.string(),
  letterCount: num,
  reason: z.string(),
  revealedWord: word.nullable(),
  result: z
    .strictObject({ names: z.array(name).min(1).max(12), finishedAt: num })
    .nullable(),
  chat: z.array(message),
});
export type State = z.infer<typeof state>;
const options = turn.extend({
  choices: z.array(z.strictObject({ choiceId: id, word })).length(3),
});
export type Choices = z.infer<typeof options>["choices"];
const fail = z.strictObject({
  ok: z.literal(false),
  code: z.string(),
  message: z.string(),
});
export const result = z.union([
  fail,
  z.strictObject({ ok: z.literal(true), serverTime: num }),
]);
export type Ack = (r: z.infer<typeof result>) => void;
const seq = turn.extend({ sequence: num });
export const events = {
  "session:ready": z.strictObject({
    code,
    playerId: id,
    token,
    name: name.optional(),
  }),
  "session:replaced": empty,
  "room:state": state,
  "room:updated": state,
  "room:host-changed": state,
  "room:vote-updated": state,
  "room:kicked": empty,
  "game:started": state,
  "game:paused": state,
  "game:resumed": state,
  "turn:started": state,
  "word:options": options,
  "word:secret": turn.extend({ word }),
  "turn:drawing": state,
  "turn:hint": state,
  "chat:message": message,
  "reaction:show": turn.extend({ reaction, playerId: id, name }),
  "guess:close": turn.extend({ guess: z.string().min(1).max(160) }),
  "guess:correct": state,
  "canvas:batch": seq.extend({ segments: z.array(segment), batchId: id }),
  "canvas:replay": seq.extend({
    segments: z.array(segment),
    reset: z.boolean(),
  }),
  "canvas:undo": seq.extend({ strokeId: id }),
  "canvas:clear": seq,
  "turn:ended": state,
  "game:finished": state,
  "sync:state": state,
  "server:error": fail,
};
export type Input = {
  [K in keyof typeof commands]: z.infer<(typeof commands)[K]>;
};
export type Output = {
  [K in keyof typeof events]: z.infer<(typeof events)[K]>;
};
export type ClientEvents = {
  [K in keyof Input]: (data: Input[K], ack: Ack) => void;
};
export type ServerEvents = { [K in keyof Output]: (data: Output[K]) => void };
export type Update = {
  [K in keyof Output]: Output[K] extends State ? K : never;
}[keyof Output];
