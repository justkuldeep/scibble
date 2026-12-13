import "./tokens.css";
import "./styles.css";
import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  IconSettings,
  IconCrown,
  IconX,
  IconCopy,
  IconLink,
  IconLogout,
  IconPencil,
  IconArrowRight,
  IconCheck,
} from "@tabler/icons-react";
import {
  categories,
  defaults,
  type State,
  type Settings,
  type Player,
} from "@game/shared";
import { useGame, send, warn, joinRoom, savedSeat } from "./realtime";
import { Game, Chat } from "./Game";
function Modal({
  children,
  close,
  label,
}: {
  children: ReactNode;
  close: () => void;
  label: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="grid gap-5" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center">
          <h2>{label}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <IconX />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Preferences({ room }: { room?: State }) {
  const [open, toggle] = useState(false),
    theme = useGame((s) => s.theme);
  return (
    <>
      <button
        className="icon"
        title="Settings"
        aria-label="Settings"
        onClick={() => toggle(true)}
      >
        <IconSettings />
      </button>
      {open && (
        <Modal label="Settings" close={() => toggle(false)}>
          <label>
            Appearance
            <select
              value={theme}
              onChange={(e) => {
                localStorage.theme = e.target.value;
                useGame.setState({ theme: e.target.value });
              }}
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
          <section className="grid gap-2 text-muted">
            <h3 className="text-[var(--text)]">Keyboard shortcuts</h3>
            <p>B brush · E eraser · F fill · Z undo</p>
            <p>
              Focus the canvas and use arrows to move. Hold Shift for larger
              steps. Press Space to start or stop drawing.
            </p>
            <p>Press / to focus chat.</p>
          </section>
          {room && (
            <>
              <CopyRoom code={room.code} />
              <button
                className="outline-btn"
                onClick={() => void send("room:leave", {})}
              >
                <IconLogout size={20} />
                Leave room
              </button>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
function CopyRoom({ code }: { code: string }) {
  const [copied, set] = useState(false);
  return (
    <button
      className="outline-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(
            location.origin + "/room/" + code,
          );
          set(true);
          setTimeout(() => set(false), 1600);
        } catch {
          warn("Copy the room link from your address bar");
        }
      }}
    >
      {copied ? <IconCheck size={20} /> : <IconLink size={20} />}
      {copied ? "Copied" : "Copy invite link"}
    </button>
  );
}
function Home() {
  const connected = useGame((s) => s.connected);
  const [name, setName] = useState<string>(localStorage.name || ""),
    [code, setCode] = useState(
      () => location.pathname.split("/room/")[1]?.toUpperCase() || "",
    ),
    [busy, setBusy] = useState(false);
  return (
    <main className="centered">
      <section className="sheet home grid gap-6">
        <header className="flex justify-between items-center">
          <h1>Scibble</h1>
          <Preferences />
        </header>
        <div className="sample">
          <svg
            viewBox="0 0 340 150"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M111 77C111 11 222 0 226 73C231 143 114 149 111 77Z" />
            <path
              d="M132 83Q170 101 214 74M132 55Q168 38 205 55"
              stroke="#d3482c"
            />
            <path d="M112 68C-27 137 103 129 218 80C338 29 265 10 112 68Z" />
            <path strokeWidth="6" d="M56 41h.1M268 117h.1M290 33h.1" />
          </svg>
        </div>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            localStorage.name = name;
            setBusy(true);
            await (code
              ? joinRoom(code, name)
              : send("room:create", { name, settings: defaults }));
            setBusy(false);
          }}
        >
          <label>
            Your name
            <input
              required
              autoComplete="nickname"
              maxLength={20}
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            <span>
              Room code <span className="text-muted">· optional</span>
            </span>
            <input
              maxLength={6}
              pattern="[A-Z2-9]{6}"
              placeholder="Six characters"
              value={code}
              onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
            />
          </label>
          <button disabled={busy || !connected} className="primary mt-2">
            {code
              ? savedSeat(code, name)
                ? "Rejoin room"
                : "Join room"
              : "Create room"}
            <IconArrowRight size={20} />
          </button>
        </form>
      </section>
    </main>
  );
}
function Count({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null),
    last = useRef(value);
  useEffect(() => {
    const from = last.current;
    last.current = value;
    if (
      from === value ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    let frame = 0;
    const start = performance.now();
    function tick(t: number) {
      const fraction = Math.max(0, Math.min(1, (t - start) / 160));
      if (ref.current)
        ref.current.textContent = Math.round(
          from + (value - from) * (1 - (1 - fraction) ** 2),
        ).toLocaleString("en-US");
      if (fraction < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <span ref={ref}>{value.toLocaleString("en-US")}</span>;
}
export function PlayerName({
  player,
  king,
}: {
  player: Player;
  king: State["king"];
}) {
  return (
    <strong className="player-name">
      <span className="truncate">{player.name}</span>
      {player.id === king && (
        <IconCrown className="crown" role="img" aria-label="King of the room" />
      )}
    </strong>
  );
}
function KingNotice({ room }: { room: State }) {
  const previous = useRef(room.king);
  const [notice, setNotice] = useState("");
  const name = room.players.find((p) => p.id === room.king)?.name;
  useEffect(() => {
    const last = previous.current;
    previous.current = room.king;
    if (!name || last === room.king) {
      setNotice("");
      return;
    }
    setNotice(
      name + (last ? " is the new King" : " has become King of the room"),
    );
    const timer = window.setTimeout(() => setNotice(""), 2000);
    return () => window.clearTimeout(timer);
  }, [room.king, name]);
  return (
    <div aria-live="polite" aria-atomic="true">
      {notice && (
        <div className="toast panel king-notice">
          <IconCrown className="crown" aria-hidden="true" />
          {notice}
        </div>
      )}
    </div>
  );
}
export function Players({ room }: { room: State }) {
  const id = useGame((s) => s.id),
    [target, setTarget] = useState<Player>();
  const host = room.host === id;
  return (
    <section className="panel players">
      <div className="panel-title">
        <h3>Players</h3>
        {room.phase !== "lobby" && <Preferences room={room} />}
      </div>
      <div className="roster">
        {room.players.map((p) => {
          const drawing = room.drawer === p.id,
            initials = p.name
              .split(" ")
              .map((n) => Array.from(n)[0])
              .slice(0, 2)
              .join("")
              .toUpperCase();
          return (
            <button
              key={p.id}
              aria-label={
                p.name +
                (room.king === p.id ? ", King of the room" : "") +
                (drawing ? ", drawing" : "") +
                (p.guessed ? ", guessed" : "")
              }
              className={
                "player " + (drawing ? "drawing" : p.guessed ? "guessed" : "")
              }
              onClick={() => setTarget(p)}
            >
              <span className="avatar">
                {drawing ? <IconPencil /> : initials}
              </span>
              <span className="min-w-0">
                <PlayerName player={p} king={room.king} />
                <small>
                  {!p.connected ? (
                    "Reconnecting"
                  ) : room.phase === "lobby" ? (
                    p.id === room.host ? (
                      "Host"
                    ) : (
                      "Joined"
                    )
                  ) : p.guessed ? (
                    "Guessed +" + p.earned
                  ) : (
                    <Count value={p.score} />
                  )}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      {target && (
        <Modal label={target.name} close={() => setTarget(undefined)}>
          <p>
            {target.id === room.host ? "Host" : "Player"} · {target.score}{" "}
            points
          </p>
          {target.id !== id && (
            <button
              className="outline-btn"
              disabled={!host && room.players.length < 3}
              onClick={() => {
                void send(host ? "room:kick" : "room:vote-kick", {
                  playerId: target.id,
                });
                setTarget(undefined);
              }}
            >
              {host ? "Remove player" : "Vote to remove"}{" "}
              {!host && "(" + target.votes + ")"}
            </button>
          )}
        </Modal>
      )}
    </section>
  );
}
function Lobby({ room }: { room: State }) {
  const host = room.host === useGame((s) => s.id),
    custom = useGame((s) => s.custom);
  const [form, set] = useState<Settings>({
      ...room.settings,
      custom: custom ?? [],
    }),
    [words, setWords] = useState(form.custom.join(", ")),
    [busy, setBusy] = useState(false);
  const current = host ? form : room.settings;
  const inherited = room.customCount > 0 && !custom?.length;
  async function save() {
    return send("room:configure", {
      keepCustom: form.category !== "Mixed" || (inherited && !words.trim()),
      settings: {
        ...form,
        custom:
          form.category !== "Mixed"
            ? []
            : words
                .split(/[,\n]/)
                .map((s) => s.trim())
                .filter(Boolean),
      },
    });
  }
  return (
    <main className="centered">
      <section className="sheet lobby grid gap-6">
        <header className="flex items-center justify-between gap-2">
          <div>
            <p className="text-muted">Room code</p>
            <h1>
              {room.code}
              <button
                className="icon"
                aria-label="Copy room code"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(room.code)
                    .then(() => warn("Code copied"))
                    .catch(() => warn(room.code))
                }
              >
                <IconCopy size={20} />
              </button>
            </h1>
          </div>
          <Preferences room={room} />
        </header>
        <div className="lobby-grid">
          <div className="grid gap-4 content-start">
            <Players room={room} />
            <CopyRoom code={room.code} />
            <Chat room={room} />
          </div>
          <form
            className="grid gap-5 content-start"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              if (await save()) await send("game:start", {});
              setBusy(false);
            }}
          >
            <h2>Game settings</h2>
            <fieldset
              disabled={!host || busy}
              className="grid grid-cols-2 gap-4"
            >
              {(
                [
                  ["rounds", "Rounds", 2, 10],
                  ["seconds", "Draw time (s)", 30, 180],
                  ["maxPlayers", "Max players", 2, 12],
                ] as const
              ).map(([key, label, min, max]) => (
                <label key={key}>
                  {label}
                  <input
                    type="number"
                    min={min}
                    max={max}
                    required
                    value={current[key] || ""}
                    onChange={(e) =>
                      set({ ...form, [key]: Number(e.target.value) })
                    }
                  />
                </label>
              ))}
              <label>
                Language
                <select
                  value={current.language}
                  onChange={(e) =>
                    set({
                      ...form,
                      language: e.target.value as Settings["language"],
                    })
                  }
                >
                  {["English", "Hindi", "Spanish"].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
              <label className="col-span-2">
                Word category
                <select
                  value={current.category}
                  onChange={(e) =>
                    set({
                      ...form,
                      category: e.target.value as Settings["category"],
                    })
                  }
                >
                  {categories.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              {current.category !== "Mixed" ? (
                <p className="col-span-2 text-muted text-sm">
                  {current.category === "Superheroes"
                    ? "Original hero names"
                    : current.category}{" "}
                  only, with no repeat answers across rounds.
                </p>
              ) : host ? (
                <label className="col-span-2">
                  Custom words
                  <textarea
                    rows={3}
                    placeholder={
                      inherited
                        ? `Keep ${room.customCount} saved words or enter replacements`
                        : "Separate words with commas"
                    }
                    value={words}
                    onChange={(e) => setWords(e.target.value)}
                  />
                </label>
              ) : (
                <p className="col-span-2">{room.customCount} custom words</p>
              )}
            </fieldset>
            {host ? (
              <div className="flex justify-between gap-2">
                <button
                  className="save"
                  type="button"
                  onClick={async () => {
                    if (await save()) warn("Settings saved");
                  }}
                >
                  Save settings
                </button>
                <button
                  className="primary"
                  disabled={
                    busy || room.players.filter((p) => p.connected).length < 2
                  }
                >
                  Start game
                </button>
              </div>
            ) : (
              <p className="text-muted">Waiting for the host to start</p>
            )}
            {host && room.players.length < 2 && (
              <p className="text-muted">Invite a second player to start.</p>
            )}
          </form>
        </div>
      </section>
    </main>
  );
}
function App() {
  const { room, theme, error, connected } = useGame();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return (
    <>
      {!room ? (
        <Home />
      ) : room.phase === "lobby" ? (
        <Lobby key={room.host} room={room} />
      ) : (
        <>
          <Game room={room} />
          <KingNotice key={room.code} room={room} />
        </>
      )}
      {(error || !connected) && (
        <div role="status" className="toast panel">
          {error || "Connecting…"}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
