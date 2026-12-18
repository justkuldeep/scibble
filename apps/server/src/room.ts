import { randomUUID, randomBytes } from "node:crypto";
import {
  teamName,
  type Output,
  type State,
  type Update,
  type Settings,
  type Player,
  type Choices,
  type Input,
  type Segment,
  type Message,
} from "@game/shared";
import {
  check,
  choices,
  order,
  hint,
  isCloseGuess,
  nextDrawer,
  score,
  sanitize,
  normalize,
  Limits,
  Fault,
  configure,
} from "./rules";
export type Send = <K extends keyof Output>(
  target: string,
  key: K,
  value: Output[K],
) => void;
type Seat = {
  player: Player;
  token: string;
  socket: string;
  expires: number;
  voters: Set<string>;
  limits: Limits;
};
export class Room {
  seats = new Map<string, Seat>();
  host = "";
  king: string | null = null;
  teamScores: number[] = [];
  private initializeTeams() {
    const count = this.settings.teamCount;
    this.teamScores = Array(count).fill(0);
    // Give connected players priority so a reserved seat cannot leave a team empty.
    const players = this.players.sort(
      (a, b) => Number(b.connected) - Number(a.connected),
    );
    players.forEach((p, i) => {
      p.team = count ? i % count : null;
    });
  }
  private smallestTeam() {
    if (!this.teamScores.length) return null;
    const sizes = this.teamScores.map(() => 0);
    for (const p of this.players) if (p.team !== null) sizes[p.team]++;
    return sizes.indexOf(Math.min(...sizes));
  }
  private award(player: Player, points: number) {
    player.score += points;
    player.earned += points;
    if (player.team !== null) this.teamScores[player.team] += points;
  }
  private updateKing() {
    const highest = Math.max(0, ...this.players.map((p) => p.score));
    if (!highest) this.king = null;
    else if (!this.king || this.seats.get(this.king)?.player.score !== highest)
      this.king = this.players.find((p) => p.score === highest)!.id;
  }
  phase: State["phase"] = "lobby";
  round = 0;
  queue: string[] = [];
  private pendingTeams: number[] = [];
  private lastDrawer = new Map<number, string>();
  drawer: string | null = null;
  turnId: string = randomUUID();
  deadline = 0;
  paused = false;
  remaining = 0;
  options: Choices = [];
  secret = "";
  indices: number[] = [];
  used = new Set<string>();
  stage = 0;
  reason = "";
  revealedWord: string | null = null;
  result: State["result"] = null;
  chat: Message[] = [];
  sequence = 0;
  history: Segment[] = [];
  batches = new Set<string>();
  strokes = new Set<string>();
  open = "";
  constructor(
    public code: string,
    public settings: Settings,
    private send: Send,
  ) {
    this.initializeTeams();
  }
  get players() {
    return [...this.seats.values()].map((s) => s.player);
  }
  get online() {
    return this.players.filter((p) => p.connected);
  }
  get active() {
    return this.phase !== "lobby" && this.phase !== "finished";
  }
  get artist() {
    return this.drawer ? this.seats.get(this.drawer) : undefined;
  }
  get duration() {
    return this.settings.seconds * 1000;
  }
  publish(key: Update, target = this.code) {
    const { custom, ...settings } = this.settings;
    this.send(target, key, {
      code: this.code,
      host: this.host,
      king: this.king,
      players: this.players,
      teamScores: this.teamScores,
      settings,
      customCount: custom.length,
      phase: this.phase,
      round: this.round,
      turnId: this.turnId,
      drawer: this.drawer,
      deadline: this.deadline,
      serverTime: Date.now(),
      paused: this.paused,
      hint:
        this.phase === "draw"
          ? hint(this.secret, this.indices, this.stage)
          : "",
      letterCount: this.secret ? this.indices.length : 0,
      reason: this.reason,
      revealedWord: this.revealedWord,
      result: this.result,
      chat: this.chat,
    });
  }
  private sendAnswer(s: Seat) {
    if (this.secret && (s === this.artist || s.player.guessed))
      this.send(s.socket, "word:secret", {
        turnId: this.turnId,
        word: this.secret,
      });
  }
  sync(s: Seat) {
    this.publish("sync:state", s.socket);
    if (s === this.artist && this.phase === "pick")
      this.send(s.socket, "word:options", {
        turnId: this.turnId,
        choices: this.options,
      });
    this.sendAnswer(s);
    for (let i = 0; i < Math.max(this.history.length, 1); i += 32)
      this.send(s.socket, "canvas:replay", {
        turnId: this.turnId,
        sequence: this.sequence,
        reset: i === 0,
        segments: this.history.slice(i, i + 32),
      });
  }
  join(
    socket: string,
    identity: ({ name: string } | { token: string }) & { avatar?: number },
  ) {
    let seat: Seat;
    if ("token" in identity) {
      const found = [...this.seats.values()].find(
        (s) => s.token === identity.token,
      );
      check(
        found && (found.player.connected || found.expires > Date.now()),
        "SESSION_EXPIRED",
        "Seat expired. Join again with your name.",
      );
      seat = found;
      if (identity.avatar !== undefined) seat.player.avatar = identity.avatar;
    } else {
      const name = sanitize(identity.name, 20);
      const existing = [...this.seats.values()].find(
        (s) => s.player.name.toLowerCase() === name.toLowerCase(),
      );
      if (existing && !existing.player.connected) {
        const seconds = Math.ceil((existing.expires - Date.now()) / 1000);
        throw new Fault(
          "SEAT_RESERVED",
          `Rejoin from your original browser or try again in ${seconds}s`,
        );
      }
      check(
        !existing,
        "NAME_TAKEN",
        "That name is already playing. Rejoin from the original browser.",
      );
      check(
        this.seats.size < this.settings.maxPlayers,
        "ROOM_FULL",
        "Room is full",
      );
      const player = {
        name,
        team: this.smallestTeam(),
        avatar: identity.avatar ?? this.seats.size,
        id: randomUUID(),
        connected: true,
        score: 0,
        earned: 0,
        guessed: false,
        votes: 0,
      };
      seat = {
        player,
        socket,
        token: "",
        expires: 0,
        voters: new Set(),
        limits: new Limits(),
      };
      this.seats.set(player.id, seat);
    }
    seat.token = randomBytes(32).toString("hex");
    seat.socket = socket;
    seat.player.connected = true;
    seat.expires = 0;
    if (!this.seats.get(this.host)?.player.connected)
      this.host = seat.player.id;
    this.send(socket, "session:ready", {
      code: this.code,
      name: seat.player.name,
      playerId: seat.player.id,
      token: seat.token,
    });
    if (this.paused && this.online.length >= 2) {
      this.paused = false;
      this.deadline = Date.now() + this.remaining;
      this.publish("game:resumed");
    }
    this.publish("room:state");
    this.sync(seat);
    return seat.player.id;
  }
  remove(id: string, temporary = false) {
    const seat = this.seats.get(id);
    if (!seat) return;
    seat.player.connected = false;
    if (temporary) {
      seat.expires = Date.now() + 60000;
      seat.socket = "";
    } else {
      this.seats.delete(id);
      if (this.king === id) this.updateKing();
    }
    for (const s of this.seats.values()) {
      s.voters.delete(id);
      s.player.votes = s.voters.size;
    }
    if (!this.seats.size) return;
    if (id === this.host) {
      this.host = (this.online[0] ?? this.players[0]).id;
      this.publish("room:host-changed");
    }
    if (this.phase === "pick" || this.phase === "draw") {
      if (this.drawer === id) this.end("Drawer left");
      else this.checkGuesses();
    }
    if (this.active && this.online.length < 2 && !this.paused) {
      this.paused = true;
      this.remaining = Math.max(0, this.deadline - Date.now());
      this.publish("game:paused");
    }
    if (this.paused && this.seats.size < 2) {
      this.reset();
      this.publish("room:updated");
    }
    this.publish("room:updated");
  }
  reset() {
    this.teamScores.fill(0);
    this.revealedWord = null;
    this.result = null;
    this.king = null;
    this.phase = "lobby";
    this.round = 0;
    this.paused = false;
    this.drawer = null;
    this.deadline = 0;
    this.queue = [];
    this.pendingTeams = [];
    this.lastDrawer.clear();
    this.secret = "";
    this.used.clear();
    this.reason = "";
    this.turnId = randomUUID();
    this.clearHistory();
    for (const p of this.players) {
      p.score = p.earned = 0;
      p.guessed = false;
    }
  }
  clearHistory() {
    this.history = [];
    this.strokes.clear();
    this.batches.clear();
    this.open = "";
    this.sequence = 0;
  }
  private takeDrawer() {
    if (!this.teamScores.length) return nextDrawer(this.queue, this.players);
    // Select at handoff so a teammate can replace a disconnected drawer.
    while (this.pendingTeams.length) {
      const team = this.pendingTeams.shift()!;
      const members = this.online.filter((p) => p.team === team);
      if (!members.length) continue;
      const previous = members.findIndex(
        (p) => p.id === this.lastDrawer.get(team),
      );
      const drawer = members[(previous + 1) % members.length].id;
      this.lastDrawer.set(team, drawer);
      return drawer;
    }
    return null;
  }
  next() {
    this.revealedWord = null;
    this.secret = "";
    let drawer = this.takeDrawer();
    if (!drawer) {
      if (this.round >= this.settings.rounds) {
        this.phase = "finished";
        const contenders = this.teamScores.length
          ? this.teamScores.map((score, i) => ({
              name: "Team " + teamName(this.teamScores.length, i),
              score,
            }))
          : this.players;
        const best = Math.max(...contenders.map((p) => p.score));
        this.result = {
          names: contenders.filter((p) => p.score === best).map((p) => p.name),
          finishedAt: Date.now(),
        };
        this.drawer = null;
        this.deadline = 0;
        this.publish("game:finished");
        return;
      }
      this.round++;
      if (this.teamScores.length)
        this.pendingTeams = this.teamScores.map((_, index) => index);
      else this.queue = this.online.map((p) => p.id);
      drawer = this.takeDrawer();
    }
    this.drawer = drawer;
    this.phase = "pick";
    this.turnId = randomUUID();
    this.stage = 0;
    this.reason = "";
    this.clearHistory();
    for (const p of this.players) {
      p.earned = 0;
      p.guessed = false;
    }
    this.options = choices(this.settings, this.used);
    this.deadline = Date.now() + 15000;
    this.publish("turn:started");
    this.send(this.artist!.socket, "word:options", {
      turnId: this.turnId,
      choices: this.options,
    });
  }
  draw(choiceId: string) {
    const option = this.options.find((c) => c.choiceId === choiceId);
    check(option, "INVALID_CHOICE", "Choose one of the three words");
    this.secret = option.word;
    this.used.add(normalize(this.secret));
    this.indices = order(this.secret);
    this.phase = "draw";
    this.deadline = Date.now() + this.duration;
    this.publish("turn:drawing");
    this.sendAnswer(this.artist!);
  }
  end(reason: string) {
    this.revealedWord =
      reason === "Time is up" &&
      this.players.some((p) => p.id !== this.drawer && !p.guessed)
        ? this.secret
        : null;
    this.phase = "end";
    this.reason = reason;
    this.deadline = Date.now() + 5000;
    // Keep the private answer available to returning solvers until the next turn.
    this.options = [];
    this.publish("turn:ended");
  }
  tick() {
    const now = Date.now();
    for (const [id, s] of this.seats)
      if (s.expires && s.expires <= now) this.remove(id);
    if (!this.seats.size || this.paused || !this.active) return;
    if (now >= this.deadline) {
      if (this.phase === "pick") this.draw(this.options[0].choiceId);
      else if (this.phase === "draw") this.end("Time is up");
      else this.next();
    } else if (this.phase === "draw") {
      const stage = Math.floor(4 * (1 - (this.deadline - now) / this.duration));
      if (stage > this.stage) {
        this.stage = stage;
        this.publish("turn:hint");
      }
    }
  }
  checkGuesses() {
    if (
      this.phase === "draw" &&
      this.online.length >= 2 &&
      this.online.every((p) => p.id === this.drawer || p.guessed)
    )
      this.end("Everyone guessed");
  }
  say(s: Seat, raw: string) {
    s.limits.take("chat", Number(process.env.CHAT_LIMIT || 5), 3000);
    const text = sanitize(raw, 160),
      p = s.player;
    const guess = normalize(text),
      answer = this.phase === "draw" ? normalize(this.secret) : "";
    // A second correct guess can be in flight when the first one ends the turn.
    if (
      this.phase === "end" &&
      this.teamScores.length &&
      this.secret &&
      guess === normalize(this.secret)
    )
      return;
    const eligible =
      this.phase === "draw" && !this.paused && s !== this.artist && !p.guessed;
    if (
      eligible &&
      answer &&
      (guess === answer || isCloseGuess(guess, answer))
    ) {
      const remaining = this.deadline - Date.now();
      check(remaining > 0, "INVALID_PHASE", "Time is up");
      if (guess !== answer) {
        this.send(s.socket, "guess:close", {
          turnId: this.turnId,
          guess: text,
        });
        return;
      }
      p.guessed = true;
      const points = score(remaining, this.duration);
      this.award(p, points);
      if (p.team === null) this.award(this.artist!.player, 100);
      this.updateKing();
      this.chat.push({
        id: randomUUID(),
        name: p.name,
        message: "guessed the word",
        success: true,
      });
      if (this.chat.length > 80) this.chat.shift();
      this.publish("guess:correct");
      this.sendAnswer(s);
      if (p.team !== null)
        this.end(teamName(this.teamScores.length, p.team) + " +" + points);
      else this.checkGuesses();
      return;
    }
    // Keep chat available without letting the drawer or a successful player
    // disclose the answer. During selection the drawer knows all three options.
    const protectedWords =
      this.phase === "pick" && s === this.artist
        ? this.options.map((o) => normalize(o.word))
        : answer
          ? [answer]
          : [];
    // Match complete words or phrases, so "Up" doesn't block "super".
    const tokens = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    const reveals = protectedWords.some((word) => {
      if (!guess.includes(word)) return false;
      for (let i = 0; i < tokens.length; i++) {
        let phrase = "";
        for (let j = i; j < tokens.length && phrase.length < word.length; j++) {
          phrase += tokens[j];
          if (phrase === word) return true;
        }
      }
      return false;
    });
    check(!reveals, "INVALID_TEXT", "Keep the word secret");
    const msg = {
      id: randomUUID(),
      name: p.name,
      message: text,
      success: false,
    };
    this.chat.push(msg);
    if (this.chat.length > 80) this.chat.shift();
    this.send(this.code, "chat:message", msg);
  }
  paint(s: Seat, b: Input["canvas:batch"]) {
    s.limits.take("paint", Number(process.env.STROKE_LIMIT || 90), 1000);
    check(
      Buffer.byteLength(JSON.stringify(b)) <= 8192 &&
        this.history.length + b.segments.length <= 18000 &&
        this.batches.size < 18000,
      "LIMIT",
      "Drawing limit reached",
    );
    if (this.batches.has(b.batchId)) return;
    let open = this.open;
    const added = new Set<string>();
    for (const seg of b.segments) {
      if (open !== seg.strokeId) {
        check(
          !this.strokes.has(seg.strokeId) && !added.has(seg.strokeId),
          "INVALID_STROKE",
          "Stroke already ended",
        );
        added.add(seg.strokeId);
      }
      if (seg.tool === "fill") {
        s.limits.take("fill", 4, 1000);
        check(
          seg.end && seg.points.length === 1,
          "INVALID_STROKE",
          "Invalid fill",
        );
      }
      open = seg.end ? "" : seg.strokeId;
    }
    this.open = open;
    for (const id of added) this.strokes.add(id);
    this.batches.add(b.batchId);
    this.history.push(...b.segments);
    this.send(this.code, "canvas:batch", { ...b, sequence: ++this.sequence });
  }
  handle(s: Seat, key: keyof Input, data: Input[keyof Input]) {
    const id = s.player.id;
    if (key === "team:move" && "team" in data) {
      check(
        this.phase === "lobby",
        "INVALID_PHASE",
        "Teams are locked during play",
      );
      check(
        id === this.host || data.playerId === id,
        "NOT_HOST",
        "You can only move yourself",
      );
      const target = this.seats.get(data.playerId);
      check(target, "INVALID_PLAYER", "Player left the room");
      check(
        data.team >= 0 && data.team < this.settings.teamCount,
        "INVALID_SETTINGS",
        "Team unavailable",
      );
      s.limits.take("team", 12, 5000);
      target.player.team = data.team;
      this.publish("room:updated");
      return;
    }
    if (key === "reaction:send" && "reaction" in data) {
      check(
        this.active && !this.paused && data.turnId === this.turnId,
        "INVALID_PHASE",
        "Reactions unavailable",
      );
      s.limits.take("reaction", 4, 4000);
      this.send(this.code, "reaction:show", {
        turnId: this.turnId,
        reaction: data.reaction,
        playerId: id,
        name: s.player.name,
      });
      return;
    }
    if (
      key === "player:avatar" &&
      "avatar" in data &&
      data.avatar !== undefined
    ) {
      s.limits.take("avatar", 5, 5000);
      s.player.avatar = data.avatar;
      this.publish("room:updated");
      return;
    }
    if (
      ["room:configure", "room:kick", "game:start", "game:return"].includes(key)
    )
      check(id === this.host, "NOT_HOST", "Host only");
    if ("turnId" in data) {
      check(data.turnId === this.turnId, "STALE_TURN", "This turn ended");
      check(id === this.drawer, "NOT_DRAWER", "Drawer only");
      check(
        !this.paused &&
          this.phase === (key === "word:choose" ? "pick" : "draw"),
        "INVALID_PHASE",
        "Action unavailable",
      );
    }
    if (key === "sync:request") {
      s.limits.take("sync", 3, 5000);
      this.sync(s);
    }
    if (key === "room:configure" && "settings" in data) {
      check(
        this.phase === "lobby" && data.settings.maxPlayers >= this.seats.size,
        "INVALID_SETTINGS",
        "Check player capacity",
      );
      s.limits.take("configure", 6, 5000);
      this.settings = configure(
        "keepCustom" in data && data.keepCustom
          ? { ...data.settings, custom: this.settings.custom }
          : data.settings,
      );
      if (this.settings.teamCount !== this.teamScores.length)
        this.initializeTeams();
      this.publish("room:updated");
    }
    if (key === "game:start") {
      check(
        this.teamScores.every((_, team) =>
          this.online.some((p) => p.team === team),
        ),
        "INVALID_PHASE",
        "Each team needs a connected player",
      );
      check(
        this.phase === "lobby" && this.online.length >= 2,
        "INVALID_PHASE",
        "Two players are required",
      );
      this.reset();
      this.publish("game:started");
      this.next();
    }
    if (key === "game:return") {
      check(this.phase === "finished", "INVALID_PHASE", "Game still running");
      this.reset();
      this.publish("room:updated");
    }
    if ("choiceId" in data) this.draw(data.choiceId);
    if ("message" in data) this.say(s, data.message);
    if ("segments" in data) this.paint(s, data);
    if (key === "canvas:undo" || key === "canvas:clear") {
      s.limits.take("edit", 8, 1000);
      const strokeId = this.history.at(-1)?.strokeId;
      if (!strokeId) return;
      this.open = "";
      const meta = { turnId: this.turnId, sequence: ++this.sequence };
      if (key === "canvas:undo") {
        this.history = this.history.filter((x) => x.strokeId !== strokeId);
        this.send(this.code, key, { ...meta, strokeId });
      } else {
        this.history = [];
        this.send(this.code, key, meta);
      }
    }
    if (
      (key === "room:kick" || key === "room:vote-kick") &&
      "playerId" in data
    ) {
      const target = this.seats.get(data.playerId);
      check(target && target !== s, "INVALID_PLAYER", "Unavailable player");
      if (key === "room:vote-kick") {
        s.limits.take("vote", 5, 10000);
        check(
          this.online.length >= 3 && target.player.connected,
          "INVALID_PLAYER",
          "Voting needs three players",
        );
        target.voters.add(id);
        target.player.votes = target.voters.size;
        this.publish("room:vote-updated");
        if (target.voters.size <= (this.online.length - 1) / 2) return;
      }
      if (target.socket) this.send(target.socket, "room:kicked", {});
      this.remove(target.player.id);
      return target.socket;
    }
  }
}
