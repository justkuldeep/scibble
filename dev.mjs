import { spawn } from "node:child_process";
const tasks = [
  [
    "apps/server/node_modules/tsx/dist/cli.mjs",
    "watch",
    "apps/server/src/index.ts",
  ],
  ["apps/web/node_modules/vite/bin/vite.js", "apps/web"],
];
const children = tasks.map((args) =>
  spawn(process.execPath, args, { stdio: "inherit" }),
);
children.forEach((child) =>
  child.once("exit", (code) => {
    children.forEach((p) => p.kill());
    process.exitCode = code ?? 0;
  }),
);
