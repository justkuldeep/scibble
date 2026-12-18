import {
  IconFlame,
  IconHeart,
  IconMoodHappy,
  IconThumbUp,
  IconVolume,
  IconVolumeOff,
} from "@tabler/icons-react";
import { reactions, type State } from "@game/shared";

import { send, usePops } from "./realtime";
import { toggleSound, useSound } from "./sound";

const icons = {
  Love: IconHeart,
  Laugh: IconMoodHappy,
  Like: IconThumbUp,
  Fire: IconFlame,
};
export function FloatingReactions({ turnId }: { turnId: string }) {
  const items = usePops((s) => s.items);
  return (
    <div
      className="reaction-stream"
      aria-live="polite"
      aria-relevant="additions"
    >
      {items
        .filter((item) => item.turnId === turnId)
        .map((item) => {
          const Icon = icons[item.reaction];
          return (
            <div key={item.id} className="reaction-pop panel">
              <Icon size={22} aria-label={item.reaction} />
              <span className="truncate">{item.name}</span>
            </div>
          );
        })}
    </div>
  );
}
export function SoundButton({ label = false }: { label?: boolean }) {
  const muted = useSound((s) => s.muted);
  const title = muted ? "Enable sounds" : "Mute sounds";
  return (
    <button
      type="button"
      className={label ? "outline-btn" : "icon"}
      aria-label={title}
      title={title}
      onClick={toggleSound}
    >
      {muted ? <IconVolumeOff size={20} /> : <IconVolume size={20} />}
      {label && title}
    </button>
  );
}
export function ReactionBar({ room }: { room: State }) {
  return (
    <div className="reaction-bar" role="group" aria-label="Reactions and sound">
      {reactions.map((reaction) => {
        const Icon = icons[reaction];
        return (
          <button
            key={reaction}
            type="button"
            className="icon"
            title={reaction}
            aria-label={reaction}
            disabled={room.paused}
            onClick={() =>
              void send("reaction:send", { turnId: room.turnId, reaction })
            }
          >
            <Icon size={21} />
          </button>
        );
      })}
      <SoundButton />
    </div>
  );
}

