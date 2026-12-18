import { useEffect, useRef, useState } from "react";
import { IconTrophy } from "@tabler/icons-react";
import type { State } from "@game/shared";

const colors = ["#ffca35", "#fa6791", "#12afd4", "#f46651", "#6cc49d"];

function Confetti() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = layer.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animations = Array.from({ length: 144 }, (_, i) => {
      const piece = document.createElement("i");
      const left = i % 2 === 0;
      const speed = 25 + Math.random() * 78;
      const lift = 106 + Math.random() * 52;
      const spin = Math.random() * 1200;
      piece.style.background = colors[i % colors.length];
      piece.style.left = left ? "0" : "100%";
      piece.style.top = "76%";
      root.append(piece);
      const frames = Array.from({ length: 41 }, (_, j) => {
        const t = j / 40;
        const x = (left ? 1 : -1) * speed * t;
        const y = 345 * t * t - 2 * lift * t;
        return {
          transform: `translate(${x}vw,${y}vh) rotate(${spin * t}deg) rotateX(${spin * t * 2}deg)`,
          opacity: Math.min(1, (1 - t) * 5),
        };
      });
      return piece.animate(frames, {
        duration: 2100 + Math.random() * 650,
        delay: (i % 3) * 470 + Math.random() * 110,
      });
    });
    return () => {
      animations.forEach((a) => a.cancel());
      root.replaceChildren();
    };
  }, []);
  return <div className="confetti" aria-hidden="true" ref={layer} />;
}

export function MatchCelebration({
  result,
  teamScores,
  serverTime,
}: {
  teamScores: State["teamScores"];
  result: NonNullable<State["result"]>;
  serverTime: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [remaining] = useState(() => 4500 - (serverTime - result.finishedAt));
  const [open, setOpen] = useState(remaining > 0);
  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    const timer = window.setTimeout(() => dialog.current?.close(), remaining);
    return () => window.clearTimeout(timer);
  }, [open, remaining]);
  const names = new Intl.ListFormat("en").format(result.names);
  const title =
    result.names.length > 1
      ? names + " tie for first!"
      : teamScores.length !== 2
        ? names + " wins!"
        : teamScores[0] > teamScores[1]
          ? "OG's are the OG's"
          : "Newbies are the new OG's";
  return (
    <>
      <p className="text-center break-words">{title}</p>
      {open && (
        <dialog
          className="winner-popup"
          ref={dialog}
          role="alertdialog"
          aria-labelledby="winner-title"
          onClose={() => setOpen(false)}
        >
          <IconTrophy size={72} className="trophy" aria-hidden="true" />
          <p className="text-muted">Game complete</p>
          <h2 id="winner-title">{title}</h2>
          <button className="primary" onClick={() => dialog.current?.close()}>
            View scores
          </button>
          <Confetti />
        </dialog>
      )}
    </>
  );
}
