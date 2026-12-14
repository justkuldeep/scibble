import { IconMoon, IconSun } from "@tabler/icons-react";
import { setTheme, useGame } from "./realtime";

export function ThemeToggle() {
  const theme = useGame((state) => state.theme);
  const nextTheme = theme === "dark" ? "light" : "dark";
  const label = "Switch to " + nextTheme + " mode";
  return (
    <button
      type="button"
      className="icon"
      title={label}
      aria-label={label}
      onClick={() => setTheme(nextTheme)}
    >
      {nextTheme === "light" ? <IconSun /> : <IconMoon />}
    </button>
  );
}
