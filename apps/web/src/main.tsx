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
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconPencil,
  IconArrowRight,
  IconCheck,
} from "@tabler/icons-react";
import {
  categories,
  teamNames,
  teamName,
  avatarId,
  defaults,
  type State,
  type Settings,
  type Player,
} from "@game/shared";
import { useGame, send, warn, joinRoom, savedSeat, setTheme } from "./realtime";
import { Game, Chat } from "./Game";
import { ThemeToggle } from "./ThemeToggle";
import { SoundButton } from "./Reactions";
import { TeamRoster } from "./TeamRoster";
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
          <button
            type="button"
            aria-label="Close"
            className="icon"
            onClick={close}
          >
            <IconX />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
// Centre and isolated crop bounds on the transparent 1254px sheet.
const portraits = [
  ["Beard", 146, 264, 226, 334],
  ["Cap", 390, 264, 224, 334],
  ["Square glasses", 630, 262, 224, 334],
  ["Spiked hair", 870, 246, 224, 368],
  ["Headset", 1115, 268, 246, 324],
  ["Ponytail", 133, 652, 244, 330],
  ["Braids", 390, 671, 222, 338],
  ["Beanie", 630, 650, 234, 338],
  ["Pixie cut", 870, 655, 222, 326],
  ["Red hair", 1114, 654, 258, 326],
  ["Twin buns", 157, 1034, 284, 336],
  ["Waves", 624, 1024, 292, 360],
  ["Pink hair", 1094, 1020, 296, 360],
  ["Curls and round glasses", "left"],
  ["Tousled hair and beard", "right"],
] as const;
function Portrait({ index }: { index: number }) {
  const portrait = portraits[index];
  if (portrait.length === 2) {
    return (
      <span
        className="portrait portrait-pair"
        role="img"
        aria-label={portrait[0]}
        style={{ backgroundPosition: portrait[1] + " center" }}
      />
    );
  }
  const [label, x, y, width, height] = portrait;
  const size = height + 36;
  const position = (center: number) =>
    ((center - size / 2) / (1254 - size)) * 100 + "%";
  const inset = (length: number) => 50 * (1 - length / size) + "%";
  return (
    <span
      className="portrait"
      role="img"
      aria-label={label}
      style={{
        backgroundSize: (1254 / size) * 100 + "%",
        backgroundPosition: position(x) + " " + position(y),
        clipPath: `inset(${inset(height)} ${inset(width)})`,
      }}
    />
  );
}
function AvatarPicker({
  value,
  choose,
}: {
  value: number;
  choose: (index: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="avatar-picker"
        aria-label="Choose avatar"
        title="Choose avatar"
        onClick={() => setOpen(true)}
      >
        <Portrait index={value} />
        <IconPencil aria-hidden="true" />
      </button>
      {open && (
        <Modal label="Choose avatar" close={() => setOpen(false)}>
          <div className="portrait-grid">
            {portraits.map(([label], index) => (
              <button
                type="button"
                key={label}
                aria-label={label}
                aria-pressed={index === value}
                onClick={() => {
                  choose(index);
                  setOpen(false);
                }}
              >
                <Portrait index={index} />
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
async function changeAvatar(avatar: number) {
  if (await send("player:avatar", { avatar }))
    localStorage.avatar = String(avatar);
}
export function Preferences({ room }: { room?: State }) {
  const me = useGame((s) => s.id);
  const player = room?.players.find((p) => p.id === me);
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
          {player && (
            <div className="flex items-center gap-3">
              <AvatarPicker value={player.avatar} choose={changeAvatar} />
              <span>{player.name}</span>
            </div>
          )}
          <label>
            Appearance
            <select
              value={theme}
              onChange={(e) =>
                setTheme(e.target.value === "light" ? "light" : "dark")
              }
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </label>
          <SoundButton label />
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
  const [avatar, setAvatar] = useState(
    () =>
      avatarId.safeParse(Number(localStorage.avatar)).data ??
      Math.floor(Math.random() * portraits.length),
  );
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
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Preferences />
          </div>
        </header>
        <div className="brand-art">
          <img src="/scibble.png" alt="Scibble" width="1024" height="1024" />
        </div>
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            localStorage.name = name;
            localStorage.avatar = String(avatar);
            setBusy(true);
            await (code
              ? joinRoom(code, name, avatar)
              : send("room:create", { name, avatar, settings: defaults }));
            setBusy(false);
          }}
        >
          <div className="flex items-end gap-3">
            <AvatarPicker value={avatar} choose={setAvatar} />
            <label className="min-w-0 flex-1">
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
          </div>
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
  const [hover, setHover] = useState<{
    id: string;
    left: number;
    top: number;
  }>();
  function showName(id: string, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const sidebar = window.innerWidth > 940;
    setHover({
      id,
      left: sidebar
        ? rect.right + 12
        : Math.min(window.innerWidth - 212, rect.left),
      top: sidebar ? rect.top + rect.height / 2 : rect.top - 8,
    });
  }
  const [collapsed, setCollapsed] = useState(
    () => localStorage.compactPlayers === "true",
  );
  const compact = room.phase !== "lobby" && collapsed;
  const grouped = room.phase !== "lobby" && room.teamScores.length > 0;
  const toggleLabel = grouped
    ? compact
      ? "Expand teams"
      : "Collapse teams"
    : compact
      ? "Show player names"
      : "Hide player names";
  const id = useGame((s) => s.id),
    [targetId, setTargetId] = useState<string>();
  const target = room.players.find((p) => p.id === targetId);
  const arranging = room.phase === "lobby" && room.settings.teamCount > 0;
  const host = room.host === id;
  function renderPlayer(p: Player) {
    const drawing = room.drawer === p.id;
    return (
      <button
        key={p.id}
        onFocus={(e) => {
          if (compact && e.currentTarget.matches(":focus-visible"))
            showName(p.id, e.currentTarget);
        }}
        onBlur={() => setHover(undefined)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setHover(undefined);
        }}
        aria-label={
          p.name +
          (p.team !== null
            ? ", " + teamName(room.teamScores.length, p.team)
            : "") +
          (compact
            ? ", " +
              p.score +
              " points" +
              (!p.connected ? ", reconnecting" : "")
            : "") +
          (room.king === p.id ? ", King of the room" : "") +
          (drawing ? ", drawing" : "") +
          (p.guessed ? ", guessed" : "")
        }
        className={
          "player " + (drawing ? "drawing" : p.guessed ? "guessed" : "")
        }
        onClick={() => {
          setHover(undefined);
          setTargetId(p.id);
        }}
      >
        <span
          className="avatar"
          onMouseEnter={(e) => showName(p.id, e.currentTarget)}
          onMouseLeave={() => setHover(undefined)}
        >
          <Portrait index={p.avatar} />
          {hover?.id === p.id && (
            <span
              className="name-tip panel"
              role="tooltip"
              style={{ left: hover.left, top: hover.top }}
            >
              {p.name}
            </span>
          )}
          {compact && room.king === p.id && (
            <IconCrown className="crown" aria-label="King of the room" />
          )}
        </span>
        {compact ? (
          <small className="min-w-0 max-w-full">
            {grouped && <span className="member-name truncate">{p.name}</span>}
            <Count value={p.score} />
          </small>
        ) : (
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
        )}
      </button>
    );
  }
  return (
    <section
      aria-label="Players"
      className={"panel players" + (compact ? " compact" : "")}
    >
      <div className="panel-title">
        <h3>Players</h3>
        {room.phase !== "lobby" && (
          <button
            className="icon"
            title={toggleLabel}
            aria-label={toggleLabel}
            onClick={() => {
              localStorage.compactPlayers = String(!compact);
              setCollapsed(!compact);
            }}
          >
            {compact ? (
              <IconLayoutSidebarLeftExpand />
            ) : (
              <IconLayoutSidebarLeftCollapse />
            )}
          </button>
        )}
      </div>
      {arranging ? (
        <TeamRoster room={room} select={setTargetId} Portrait={Portrait} />
      ) : (
        <div
          className={grouped ? "roster grouped" : "roster"}
          onScroll={() => setHover(undefined)}
        >
          {grouped
            ? room.teamScores.map((_, team) => {
                const members = room.players.filter((p) => p.team === team);
                return (
                  <section
                    className="side-team"
                    key={team}
                    aria-label={teamName(room.teamScores.length, team)}
                  >
                    <h4>{teamName(room.teamScores.length, team)}</h4>
                    <div className="side-members">
                      {members.length ? (
                        members.map(renderPlayer)
                      ) : (
                        <span className="text-muted text-xs p-2 block">
                          Empty
                        </span>
                      )}
                    </div>
                  </section>
                );
              })
            : room.players.map(renderPlayer)}
        </div>
      )}
      {room.phase !== "lobby" && (
        <div className="player-settings">
          <Preferences room={room} />
        </div>
      )}
      {target && (
        <Modal label={target.name} close={() => setTargetId(undefined)}>
          <p>
            {target.id === room.host ? "Host" : "Player"} · {target.score}{" "}
            points
          </p>
          {arranging && (host || target.id === id) && (
            <label>
              Team
              <select
                value={target.team ?? ""}
                onChange={(e) => {
                  void send("team:move", {
                    playerId: target.id,
                    team: Number(e.target.value),
                  });
                  setTargetId(undefined);
                }}
              >
                {room.teamScores.map((_, i) => (
                  <option key={i} value={i}>
                    {teamName(room.teamScores.length, i)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {target.id !== id && (
            <button
              className="outline-btn"
              disabled={!host && room.players.length < 3}
              onClick={() => {
                void send(host ? "room:kick" : "room:vote-kick", {
                  playerId: target.id,
                });
                setTargetId(undefined);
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
  const id = useGame((s) => s.id),
    player = room.players.find((p) => p.id === id),
    host = room.host === id,
    custom = useGame((s) => s.custom);
  const [form, set] = useState<Settings>({
      ...room.settings,
      custom: custom ?? [],
    }),
    [words, setWords] = useState(form.custom.join(", ")),
    [busy, setBusy] = useState(false);
  const current = host ? form : room.settings;
  const online = room.players.filter((p) => p.connected).length;
  const needed = Math.max(2, current.teamCount);
  const emptyTeam =
    current.teamCount === room.settings.teamCount &&
    room.teamScores.some(
      (_, team) => !room.players.some((p) => p.connected && p.team === team),
    );
  const inherited = room.customCount > 0 && !custom?.length;
  async function changeTeams(teamCount: number) {
    // Publish the lineup immediately without saving unrelated edits in the form.
    setBusy(true);
    const ok = await send("room:configure", {
      keepCustom: true,
      settings: {
        ...room.settings,
        custom: [],
        teamCount,
        maxPlayers: Math.max(room.settings.maxPlayers, teamCount),
      },
    });
    if (ok)
      set((previous) => ({
        ...previous,
        teamCount,
        maxPlayers: Math.max(previous.maxPlayers, teamCount),
      }));
    setBusy(false);
  }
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
          <div className="flex items-center gap-2">
            {player && (
              <AvatarPicker value={player.avatar} choose={changeAvatar} />
            )}
            <ThemeToggle />
            <Preferences room={room} />
          </div>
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
              <label className={current.teamCount ? "" : "col-span-2"}>
                Game mode
                <select
                  value={current.teamCount ? "teams" : "classic"}
                  onChange={(e) =>
                    void changeTeams(e.target.value === "teams" ? 2 : 0)
                  }
                >
                  <option value="classic">Classic</option>
                  <option value="teams">Team battle</option>
                </select>
              </label>
              {current.teamCount > 0 && (
                <>
                  <label>
                    Teams
                    <select
                      value={current.teamCount}
                      onChange={(e) => void changeTeams(Number(e.target.value))}
                    >
                      {teamNames.slice(1).map((_, i) => (
                        <option key={i} value={i + 2}>
                          {i + 2}
                        </option>
                      ))}
                    </select>
                  </label>
                  <p className="col-span-2 text-muted text-sm">
                    Each team draws once per round. The first correct guess
                    scores for the guesser’s team and ends the turn.{" "}
                    {host && "Changing the team count reassigns players. "}
                    <a className="underline" href="#team-roster">
                      View teams
                    </a>
                  </p>
                </>
              )}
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
                    min={key === "maxPlayers" ? needed : min}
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
                  disabled={busy}
                  onClick={async () => {
                    if (await save()) warn("Settings saved");
                  }}
                >
                  Save settings
                </button>
                <button
                  className="primary"
                  disabled={
                    busy ||
                    online < needed ||
                    current.maxPlayers < needed ||
                    emptyTeam
                  }
                >
                  Start game
                </button>
              </div>
            ) : (
              <p className="text-muted">Waiting for the host to start</p>
            )}
            {host &&
              (online < needed || current.maxPlayers < needed || emptyTeam) && (
                <p className="text-muted">
                  {current.maxPlayers < needed
                    ? "Increase max players to fit all teams."
                    : current.teamCount
                      ? "Each team needs a connected player to start."
                      : "Invite a second player to start."}
                </p>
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
