import { randomInt, randomUUID } from "node:crypto";
import type { Settings, Player } from "@game/shared";
import { animals, items, countries } from "./dictionaries/common";
import {
  cars,
  movies,
  celebrities,
  indianNames,
  heroes,
} from "./dictionaries/names";
export function check(
  value: unknown,
  code: string,
  message: string,
): asserts value {
  if (!value) throw new Fault(code, message);
}
export class Fault extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export const clean = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[\p{C}<>]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
export const normalize = (s: string) =>
  clean(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const blocked =
  /fuck|shit|bitch|cunt|porn|nigg[ae]|nigger|sex|puta|mierda|चूत|गांड|भोसड़/iu;
export function sanitize(s: string, max: number) {
  const value = clean(s);
  check(
    value.length && value.length <= max && !blocked.test(normalize(value)),
    "INVALID_TEXT",
    "Please use different text",
  );
  return value;
}
const lists = {
  English:
    "planet apple lighthouse balloon candle bridge rainbow backpack cactus penguin castle dinosaur umbrella butterfly telescope bicycle mountain camera pizza elephant octopus snowman watermelon train mushroom guitar moon submarine volcano giraffe airplane sailboat hammer banana piano turtle rocket spider dragon feather palm-tree dolphin sunflower pineapple robot owl ladder windmill waterfall strawberry teapot violin carrot compass whale crown envelope watch treehouse skateboard mermaid",
  Hindi:
    "सेब चाँद सूरज तारा किताब पहाड़ नदी हाथी बिल्ली जहाज़ कुर्सी घड़ी बादल गेंद पेड़ घर फूल पंखा मछली पतंग रेल कछुआ केला गाजर जूता मोर शेर खरगोश छाता साइकिल चाबी तितली",
  Spanish:
    "planeta manzana faro globo vela puente arcoíris mochila cactus pingüino castillo dinosaurio paraguas mariposa telescopio bicicleta montaña cámara pizza elefante pulpo sandía tren guitarra luna volcán jirafa avión barco martillo plátano piano tortuga araña dragón",
};
export function configure(s: Settings) {
  check(
    s.teamCount <= s.maxPlayers,
    "INVALID_SETTINGS",
    "Increase max players or reduce the team count",
  );
  const custom = [...new Set(s.custom.map((w) => sanitize(w, 32)))];
  check(
    custom.every(
      (w) =>
        /^[\p{L}\p{M} -]+$/u.test(w) && letters(w).filter(isLetter).length >= 2,
    ),
    "INVALID_SETTINGS",
    "Use at least two letters per word",
  );
  return { ...s, custom };
}
export function wordPool(s: Settings) {
  const lang = s.language;
  const domains = {
    Cars: cars,
    Animals: animals[lang],
    "Indian names": indianNames,
    Countries: countries[lang],
    Movies: movies,
    Superheroes: heroes,
    Celebrities: celebrities,
    Items: items[lang],
    Mixed: [
      ...s.custom,
      ...lists[lang].split(" "),
      ...items[lang],
      ...animals[lang],
    ],
  } satisfies Record<Settings["category"], string[]>;
  const unique = new Map<string, string>();
  for (const word of domains[s.category]) {
    const key = normalize(word);
    if (key && !blocked.test(key) && !unique.has(key)) unique.set(key, word);
  }
  return unique;
}
export function choices(s: Settings, used: Set<string>) {
  const available = [...wordPool(s)].filter(([key]) => !used.has(key));
  check(available.length >= 3, "INVALID_SETTINGS", "Not enough unique words");
  return Array.from({ length: 3 }, () => ({
    choiceId: randomUUID(),
    word: available.splice(randomInt(available.length), 1)[0][1],
  }));
}
const splitter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
const letters = (w: string) =>
  Array.from(splitter.segment(w), (x) => x.segment);

// Inputs use the same normalization as exact guesses. After the first
// difference, one insertion, deletion, replacement or swap must fix the rest.
export function isCloseGuess(guess: string, answer: string) {
  if (!guess || !answer || guess === answer) return false;
  let a = letters(guess),
    b = letters(answer);
  if (a.length > b.length) [a, b] = [b, a];
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length)
    return a.slice(i).every((ch, k) => ch === b[i + k + 1]);
  if (a.slice(i + 1).every((ch, k) => ch === b[i + k + 1])) return true;
  return (
    a[i] === b[i + 1] &&
    a[i + 1] === b[i] &&
    a.slice(i + 2).every((ch, k) => ch === b[i + k + 2])
  );
}

const isLetter = (s: string) => /\p{L}/u.test(s);
export function order(w: string) {
  const indices = letters(w)
    .map((c, i) => (isLetter(c) ? i : -1))
    .filter((i) => i >= 0);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices;
}
export function hint(w: string, indices: number[], stage: number) {
  const shown = indices.slice(
    0,
    Math.min(stage, Math.floor(indices.length / 2)),
  );
  return letters(w)
    .map((c, i) => (!isLetter(c) || shown.includes(i) ? c : "_"))
    .join("");
}
export const score = (remaining: number, duration: number) =>
  100 + Math.round(400 * Math.max(0, Math.min(1, remaining / duration)));
export function nextDrawer(queue: string[], players: Player[]) {
  while (queue.length) {
    const id = queue.shift()!;
    if (players.some((p) => p.id === id && p.connected)) return id;
  }
  return null;
}
export class Limits {
  buckets = new Map<string, number[]>();
  take(key: string, limit: number, ms: number) {
    const now = Date.now(),
      times = (this.buckets.get(key) ?? []).filter((t) => now - t < ms);
    check(times.length < limit, "RATE_LIMITED", "Slow down and try again");
    times.push(now);
    this.buckets.set(key, times);
  }
}
