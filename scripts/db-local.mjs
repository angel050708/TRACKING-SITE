// Private PostgreSQL for development: its own cluster in .data/pg, port 5544, reachable only from this machine.
// Usage: node scripts/db-local.mjs start | stop
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";

const PORT = "5544";
const DATABASES = ["tracking", "tracking_test"];
const dataRoot = path.resolve(import.meta.dirname, "..", ".data");
const cluster = path.join(dataRoot, "pg");
const exe = process.platform === "win32" ? ".exe" : "";

function findBinDir() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const windowsRoot = "C:\\Program Files\\PostgreSQL";
  if (process.platform === "win32" && existsSync(windowsRoot)) {
    const newest = readdirSync(windowsRoot).sort((a, b) => Number(b) - Number(a))[0];
    if (newest) return path.join(windowsRoot, newest, "bin");
  }
  return ""; // fall back to PATH
}

const binDir = findBinDir();
const bin = (name) => (binDir ? path.join(binDir, name + exe) : name);
const run = (name, args) => execFileSync(bin(name), args, { stdio: "inherit" });
const isRunning = () =>
  spawnSync(bin("pg_ctl"), ["status", "-D", cluster], { stdio: "ignore" }).status === 0;

function start() {
  if (!existsSync(cluster)) {
    mkdirSync(dataRoot, { recursive: true });
    run("initdb", ["-D", cluster, "-U", "tracking", "-A", "trust", "-E", "UTF8", "--no-locale"]);
  }
  if (!isRunning()) {
    // stdio ignored: on Windows the server inherits the pipes and would keep this script open.
    // Small shared memory: on Windows a large block often cannot be mapped again by new connections (error 487).
    const options = `-p ${PORT} -c listen_addresses=127.0.0.1 -c shared_buffers=32MB`;
    const log = path.join(dataRoot, "pg.log");
    execFileSync(bin("pg_ctl"), ["start", "-w", "-D", cluster, "-l", log, "-o", options], {
      stdio: "ignore",
    });
  }
  const connection = ["-h", "127.0.0.1", "-p", PORT, "-U", "tracking"];
  for (const name of DATABASES) {
    // Fails harmlessly when the database already exists.
    spawnSync(bin("createdb"), [...connection, name], { stdio: "ignore" });
  }
  console.log(`PostgreSQL listo en 127.0.0.1:${PORT}`);
}

function stop() {
  if (isRunning()) run("pg_ctl", ["stop", "-D", cluster, "-m", "fast"]);
}

const command = process.argv[2];
if (command === "start") start();
else if (command === "stop") stop();
else {
  console.error("Uso: node scripts/db-local.mjs start | stop");
  process.exit(1);
}
