import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const agentPort = process.env.AGENT_PORT ?? "3000";
const webPort = process.env.PORT ?? "8787";
// Windows ships npx/npm as .cmd shims. CreateProcess cannot spawn them unless
// Node goes through cmd.exe.
const shell = process.platform === "win32";

console.log("[item-seller] Starting agent backend + Hono Phone PWA...");

const agentProc = spawn(
  "npx",
  [
    "--no-install",
    "agent-sdk",
    "serve",
    "--dir",
    ".",
    "--mode",
    "single",
    "--dev",
    "--host",
    "127.0.0.1",
    "--port",
    agentPort,
  ],
  {
    cwd: rootDir,
    stdio: "inherit",
    env: { ...process.env },
    shell,
  }
);

const webProc = spawn("npm", ["run", "start"], {
  cwd: __dirname,
  stdio: "inherit",
  env: {
    ...process.env,
    AGENT_URL: `http://127.0.0.1:${agentPort}`,
    PORT: webPort,
    HOST: process.env.HOST ?? "0.0.0.0",
  },
  shell,
});

function shutdown(signal) {
  agentProc.kill(signal);
  webProc.kill(signal);
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

agentProc.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`[item-seller] Agent backend exited with code ${code}`);
    webProc.kill("SIGTERM");
    process.exit(code);
  }
});

webProc.on("exit", (code) => {
  if (code && code !== 0) {
    console.error(`[item-seller] Phone UI exited with code ${code}`);
    agentProc.kill("SIGTERM");
    process.exit(code);
  }
});
