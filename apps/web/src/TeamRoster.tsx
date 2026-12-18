import { useEffect, useRef, useState, type ComponentType } from "react";
import { teamName, type State } from "@game/shared";
import { IconGripVertical, IconCheck } from "@tabler/icons-react";
import { send, useGame } from "./realtime";

type Drag = {
  team: number;
  pointer: number;
  playerId: string;
  x: number;
  y: number;
};
function destination(x: number, y: number) {
  const zone = document
    .elementFromPoint(x, y)
    ?.closest<HTMLElement>("[data-team]");
  return zone ? Number(zone.dataset.team) : undefined;
}

export function TeamRoster({
  room,
  select,
  Portrait,
}: {
  room: State;
  select: (id: string) => void;
  Portrait: ComponentType<{ index: number }>;
}) {
  const id = useGame((s) => s.id);
  const host = room.host === id;
  const mine = room.players.find((p) => p.id === id)?.team;
  const start = useRef<Drag | null>(null);
  const moved = useRef(false);
  const [drag, setDrag] = useState<{
    avatar: number;
    x: number;
    y: number;
    over?: number;
  }>();
  function cancel() {
    start.current = null;
    setDrag(undefined);
  }
  useEffect(() => {
    const from = start.current;
    if (
      from &&
      !room.players.some(
        (p) =>
          p.id === from.playerId &&
          (host || p.id === id) &&
          p.team === from.team,
      )
    )
      cancel();
  }, [room, host, id]);
  useEffect(() => {
    if (!drag) return;
    const { x, y } = drag;
    const speed = y < 48 ? -8 : y > window.innerHeight - 48 ? 8 : 0;
    if (!speed) return;
    const timer = window.setInterval(() => {
      window.scrollBy(0, speed);
      const over = destination(x, y);
      setDrag((current) =>
        current && current.over !== over ? { ...current, over } : current,
      );
    }, 16);
    return () => window.clearInterval(timer);
  }, [drag]);
  return (
    <div className="roster team-roster" id="team-roster">
      <p className="text-sm text-muted">
        {host
          ? "Drag any avatar between teams. Use Join to move yourself."
          : "Choose Join or drag your avatar to another team."}
      </p>
      {room.teamScores.map((_, team) => {
        const members = room.players.filter((p) => p.team === team);
        return (
          <section
            key={team}
            aria-label={teamName(room.teamScores.length, team)}
            data-team={team}
            className={drag?.over === team ? "drop-zone over" : "drop-zone"}
          >
            <div className="team-heading">
              <h3>
                {teamName(room.teamScores.length, team)}{" "}
                <span>{members.length}</span>
              </h3>
              {mine === team ? (
                <span className="current-team">
                  <IconCheck size={16} aria-hidden="true" />
                  Your team
                </span>
              ) : (
                <button
                  type="button"
                  className="join-team"
                  aria-label={"Join " + teamName(room.teamScores.length, team)}
                  onClick={() => void send("team:move", { playerId: id, team })}
                >
                  Join
                </button>
              )}
            </div>
            {!members.length && <p className="text-sm text-muted">Drop here</p>}
            <div className="team-members">
              {members.map((p) => {
                const movable = host || p.id === id;
                const role = !p.connected
                  ? "Reconnecting"
                  : p.id === room.host
                    ? "Host"
                    : p.id === id
                      ? "You"
                      : "";
                return (
                  <button
                    type="button"
                    key={p.id}
                    className={movable ? "movable" : ""}
                    aria-label={
                      p.name +
                      ", " +
                      teamName(room.teamScores.length, team) +
                      (role ? ", " + role : "")
                    }
                    title={p.name + (movable ? " · Move to team" : "")}
                    onClick={(e) => {
                      if (e.detail === 0 || !moved.current) select(p.id);
                    }}
                    onPointerDown={(e) => {
                      if (!e.isPrimary || e.button !== 0 || start.current)
                        return;
                      moved.current = false;
                      if (!movable) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      start.current = {
                        pointer: e.pointerId,
                        playerId: p.id,
                        team,
                        x: e.clientX,
                        y: e.clientY,
                      };
                    }}
                    onPointerMove={(e) => {
                      const from = start.current;
                      if (
                        !from ||
                        from.pointer !== e.pointerId ||
                        from.playerId !== p.id
                      )
                        return;
                      if (
                        !moved.current &&
                        Math.hypot(e.clientX - from.x, e.clientY - from.y) < 5
                      )
                        return;
                      moved.current = true;
                      setDrag({
                        avatar: p.avatar,
                        x: e.clientX,
                        y: e.clientY,
                        over: destination(e.clientX, e.clientY),
                      });
                    }}
                    onPointerUp={(e) => {
                      if (
                        start.current?.pointer !== e.pointerId ||
                        start.current.playerId !== p.id
                      )
                        return;
                      const to = destination(e.clientX, e.clientY);
                      cancel();
                      if (moved.current && to !== undefined && to !== team)
                        void send("team:move", { playerId: p.id, team: to });
                    }}
                    onLostPointerCapture={cancel}
                    onPointerCancel={cancel}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") cancel();
                    }}
                  >
                    <span className="avatar">
                      {movable && (
                        <IconGripVertical
                          className="drag-grip"
                          size={16}
                          aria-hidden="true"
                        />
                      )}
                      <Portrait index={p.avatar} />
                    </span>
                    <span className="truncate w-full">{p.name}</span>
                    {role && <small>{role}</small>}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      {drag && (
        <span
          className="avatar drag-portrait"
          aria-hidden="true"
          style={{ left: drag.x, top: drag.y }}
        >
          <Portrait index={drag.avatar} />
        </span>
      )}
    </div>
  );
}
