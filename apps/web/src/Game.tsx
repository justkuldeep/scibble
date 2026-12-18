import { useEffect, useRef, useState } from "react";
import {
  IconClock,
  IconCornerDownLeft,
  IconMessage,
  IconX,
} from "@tabler/icons-react";
import { teamName, type State } from "@game/shared";
import { play } from "./sound";
import { FloatingReactions, ReactionBar } from "./Reactions";
import { useGame, send } from "./realtime";
import { ThemeToggle } from "./ThemeToggle";
import { MatchCelebration } from "./MatchCelebration";
import { Players, Preferences, PlayerName } from "./main";
import { Canvas } from "./Canvas";
function Header({ room }: { room: State }) {
  const { offset, secret } = useGame(),
    [now, set] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => set(Date.now()), 100);
    return () => clearInterval(t);
  }, []);
  const ms = Math.max(0, room.deadline - now - offset),
    duration =
      room.phase === "pick"
        ? 15
        : room.phase === "draw"
          ? room.settings.seconds
          : 5,
    left = Math.min(duration, Math.ceil(ms / 1000));
  const name = room.players.find((p) => p.id === room.drawer)?.name;
  useEffect(() => {
    if (room.phase === "draw" && !room.paused && left > 0 && left <= 5)
      play("tick");
  }, [room.phase, room.paused, left]);
  const displayWord = secret || room.hint;
  const countLabel = room.letterCount === 1 ? "letter" : "letters";
  return (
    <header className="game-head">
      <span>
        Round {room.round} of {room.settings.rounds}
      </span>
      <div className="turn-info">
        {room.phase === "draw" ? (
          <p className="truncate" title={name + " is drawing"}>
            {name}
            <span> is drawing</span>
          </p>
        ) : (
          <p className="phase-label truncate">
            {room.phase === "pick" ? name + " is choosing" : "Turn over"}
          </p>
        )}
        {displayWord && (
          <div className="word-display" aria-live="polite">
            <div
              className={"hint" + (displayWord.length > 12 ? " long-hint" : "")}
              style={{
                fontSize:
                  displayWord.length > 12
                    ? "clamp(12px,1.3vw,20px)"
                    : undefined,
              }}
            >
              {displayWord.toUpperCase()}
            </div>
            <span
              className="letter-count"
              title={room.letterCount + " " + countLabel}
            >
              {room.letterCount}
              <span> {countLabel}</span>
            </span>
          </div>
        )}
      </div>
      <div className="timer-controls">
        <ThemeToggle />
        <span className={"clock " + (left <= 10 ? "warning" : "")}>
          <IconClock />
          {room.paused
            ? "Paused"
            : Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0")}
        </span>
      </div>
      <div className="track">
        <div
          style={{
            transform:
              "scaleX(" +
              (room.paused ? 0 : Math.min(1, ms / (duration * 1000))) +
              ")",
          }}
        />
      </div>
      {room.teamScores.length > 0 && <TeamScores room={room} />}
    </header>
  );
}
export function Chat({ room }: { room: State }) {
  const id = useGame((s) => s.id);
  const closeGuess = useGame((s) => s.closeGuess);
  const guessing =
    room.phase === "draw" &&
    !room.paused &&
    id !== room.drawer &&
    !room.players.find((p) => p.id === id)?.guessed;
  const [value, set] = useState(""),
    [open, toggle] = useState(false),
    input = useRef<HTMLInputElement>(null),
    list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    function resize() {
      document.documentElement.style.setProperty(
        "--keyboard",
        Math.max(
          0,
          innerHeight -
            (viewport?.height ?? innerHeight) -
            (viewport?.offsetTop ?? 0),
        ) + "px",
      );
    }
    resize();
    viewport?.addEventListener("resize", resize);
    return () => viewport?.removeEventListener("resize", resize);
  }, []);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [room.chat, open, closeGuess]);
  useEffect(() => {
    function focus(e: KeyboardEvent) {
      if (e.key === "Escape") toggle(false);
      if (
        e.key === "/" &&
        !document.querySelector("dialog[open]") &&
        !(
          e.target instanceof HTMLElement &&
          e.target.matches("input,textarea,select")
        )
      ) {
        e.preventDefault();
        toggle(true);
        requestAnimationFrame(() => input.current?.focus());
      }
    }
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);
  return (
    <>
      <div className="mobile chat-actions">
        <button className="chat-toggle panel" onClick={() => toggle(true)}>
          <IconMessage size={20} />
          Chat · {room.chat.length}
        </button>
        {room.phase !== "lobby" && room.phase !== "finished" && (
          <ReactionBar room={room} />
        )}
      </div>
      <section className={"panel chat " + (open ? "open" : "")}>
        <div className="panel-title">
          <h3>Chat</h3>
          <button
            className="icon mobile"
            aria-label="Close chat"
            onClick={() => toggle(false)}
          >
            <IconX />
          </button>
        </div>
        <div className="messages" aria-live="polite" role="log" ref={list}>
          {room.chat.map((m) => (
            <p key={m.id} className={m.success ? "success" : ""}>
              <strong>{m.name}</strong> {m.message}
            </p>
          ))}
          {guessing && closeGuess && (
            <p>
              <strong>{closeGuess}</strong> is close
            </p>
          )}
        </div>
        {room.phase !== "lobby" && room.phase !== "finished" && (
          <ReactionBar room={room} />
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (value.trim()) {
              void send("chat:send", { message: value });
              set("");
            }
          }}
        >
          <input
            ref={input}

            maxLength={160}
            aria-label={guessing ? "Your guess" : "Chat message"}
            placeholder={guessing ? "Type your guess" : "Type a message"}
            value={value}
            onChange={(e) => set(e.target.value)}
          />
          <button
            className="icon"
            aria-label={guessing ? "Send guess" : "Send message"}
          >
            <IconCornerDownLeft />
          </button>
        </form>
      </section>
    </>
  );
}
function TeamScores({ room, final = false }: { room: State; final?: boolean }) {
  const id = useGame((s) => s.id);
  const mine = room.players.find((p) => p.id === id)?.team;
  const teams = room.teamScores.map((score, index) => ({ score, index }));
  if (final) teams.sort((a, b) => b.score - a.score);
  return (
    <ul
      className={final ? "team-results" : "team-strip"}
      aria-label="Team scores"
    >
      {teams.map(({ index, score }) => (
        <li key={index} className={index === mine ? "my-team" : ""}>
          <span>
            {teamName(room.teamScores.length, index)}
            {index === mine && " (you)"}
          </span>
          <strong>{score.toLocaleString()}</strong>
        </li>
      ))}
    </ul>
  );
}
function standings(room: State) {
  return room.players
    .slice()
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.id === room.king) - Number(a.id === room.king),
    );
}
function Scores({ room }: { room: State }) {
  const sorted = standings(room);
  return (
    <ol className="scores">
      {sorted.map((p, i) => (
        <li key={p.id}>
          <span className="text-muted">{i + 1}</span>
          <PlayerName player={p} king={room.king} />
          {p.team !== null && (
            <small>{teamName(room.teamScores.length, p.team)}</small>
          )}
          {p.earned > 0 && room.phase === "end" && (
            <span className={p.guessed ? "text-success" : ""}>+{p.earned}</span>
          )}
          <span>{p.score.toLocaleString()}</span>
        </li>
      ))}
    </ol>
  );
}
export function Game({ room }: { room: State }) {
  const { id, options, connected } = useGame(),
    mine = id === room.drawer;
  if (room.phase === "finished")
    return (
      <main className="centered">
        <section className="sheet final grid gap-6">
          <header className="flex justify-between">
            <h1>Final scores</h1>
            <Preferences room={room} />
          </header>
          {room.result && (
            <MatchCelebration
              result={room.result}
              teamScores={room.teamScores}
              serverTime={room.serverTime}
            />
          )}
          {room.teamScores.length ? (
            <TeamScores room={room} final />
          ) : (
            <div className="podium">
              {standings(room)
                .slice(0, 3)
                .map((p, i) => (
                  <div key={p.id}>
                    <PlayerName player={p} king={room.king} />
                    <p>{p.score.toLocaleString()}</p>
                    <span>{i + 1}</span>
                  </div>
                ))}
            </div>
          )}
          {(room.teamScores.length > 0 || room.players.length > 3) && (
            <Scores room={room} />
          )}
          <Chat room={room} />
          {room.host === id ? (
            <button
              className="primary"
              onClick={() => void send("game:return", {})}
            >
              Return to lobby
            </button>
          ) : (
            <p>Waiting for the host</p>
          )}
        </section>
      </main>
    );
  return (
    <main className="game">
      <Header room={room} />
      <div className="game-body">
        <Players room={room} />
        <div className="desk">
          <FloatingReactions turnId={room.turnId} />
          <Canvas
            enabled={mine && room.phase === "draw" && !room.paused && connected}
            turnId={room.turnId}
          />
          {(room.phase !== "draw" || room.paused) && (
            <section className="overlay" aria-live="polite">
              {room.paused ? (
                <h2>Waiting for another player</h2>
              ) : room.phase === "pick" ? (
                mine ? (
                  <>
                    <h2>Choose a word</h2>
                    <div className="flex gap-3 flex-wrap justify-center">
                      {options.map((o) => (
                        <button
                          className="primary"
                          key={o.choiceId}
                          onClick={() =>
                            void send("word:choose", {
                              turnId: room.turnId,
                              choiceId: o.choiceId,
                            })
                          }
                        >
                          {o.word}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <h2>
                    {room.teamScores.length
                      ? "Team " +
                        teamName(
                          room.teamScores.length,
                          room.players.find((p) => p.id === room.drawer)
                            ?.team ?? 0,
                        ) +
                        " is choosing a word"
                      : "Waiting for a word"}
                  </h2>
                )
              ) : (
                <>
                  <h2>{room.reason}</h2>
                  {room.revealedWord && (
                    <p className="answer-reveal" role="status">
                      The word was <strong>{room.revealedWord}</strong>
                    </p>
                  )}
                  <Scores room={room} />
                </>
              )}
            </section>
          )}
        </div>
        <Chat room={room} />
      </div>
    </main>
  );
}
