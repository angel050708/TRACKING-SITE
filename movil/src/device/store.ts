// Everything the app remembers except the token. Synchronous on purpose: checking the shift and saving
// the point happen in one go, so the task without a screen and the interface never step on each other.
import { openDatabaseSync, type SQLiteDatabase } from "expo-sqlite";
import { MAX_AGE_MS, MAX_QUEUE, type QueuedPosition } from "../core/queue";
import type { Snapshot } from "../core/status";

type Saved = Omit<Snapshot, "pending"> & {
  /** Android first hands out the last known location, taken before the shift: it must not be recorded. */
  fixesAfter: number;
  lastRecorded: QueuedPosition | null;
  lastAttemptAt: number | null;
  watchdogArmedAt: number | null;
  /** The code of the link already dealt with: Android gives the same link again when reopening the app. */
  handledCode: string | null;
};

const EMPTY: Saved = {
  vehicle: null,
  linked: false,
  consentAt: null,
  answered: [],
  shiftStartedAt: null,
  lastFix: null,
  lastSentAt: null,
  failures: 0,
  failureReason: null,
  rejected: false,
  clockSkewMs: 0,
  fixesAfter: 0,
  lastRecorded: null,
  lastAttemptAt: null,
  watchdogArmedAt: null,
  handledCode: null,
};

let opened: SQLiteDatabase | undefined;

function db(): SQLiteDatabase {
  if (!opened) {
    const database = openDatabaseSync("conductor.db");
    database.execSync(`
      PRAGMA journal_mode = WAL;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS state (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS position (recorded_at INTEGER PRIMARY KEY, body TEXT NOT NULL);
    `);
    opened = database;
  }
  return opened;
}

export function read<K extends keyof Saved>(key: K): Saved[K] {
  const row = db().getFirstSync<{ value: string }>("SELECT value FROM state WHERE key = ?", key);
  return row ? (JSON.parse(row.value) as Saved[K]) : EMPTY[key];
}

function put(patch: Partial<Saved>) {
  for (const [key, value] of Object.entries(patch)) {
    db().runSync("INSERT OR REPLACE INTO state VALUES (?, ?)", key, JSON.stringify(value));
  }
}

export const write = (patch: Partial<Saved>): void => db().withTransactionSync(() => put(patch));

export function countPending(): number {
  return db().getFirstSync<{ n: number }>("SELECT count(*) AS n FROM position")?.n ?? 0;
}

export function readSnapshot(): Snapshot {
  const rows = db().getAllSync<{ key: string; value: string }>("SELECT key, value FROM state");
  const saved = Object.fromEntries(rows.map(({ key, value }) => [key, JSON.parse(value)]));
  return { ...EMPTY, ...saved, pending: countPending() };
}

/** The oldest points first. */
export function nextPositions(limit: number): QueuedPosition[] {
  return db()
    .getAllSync<{ body: string }>("SELECT body FROM position ORDER BY recorded_at LIMIT ?", limit)
    .map((row) => JSON.parse(row.body) as QueuedPosition);
}

/** Saves the points and what goes with them, and forgets what is too old or too much. */
export function savePositions(positions: QueuedPosition[], patch: Partial<Saved>): void {
  db().withTransactionSync(() => {
    for (const position of positions) {
      db().runSync(
        "INSERT OR IGNORE INTO position VALUES (?, ?)",
        position.recordedAt,
        JSON.stringify(position),
      );
    }
    const newest = positions.at(-1);
    if (newest) {
      db().runSync("DELETE FROM position WHERE recorded_at < ?", newest.recordedAt - MAX_AGE_MS);
      db().runSync(
        `DELETE FROM position WHERE recorded_at <=
           (SELECT recorded_at FROM position ORDER BY recorded_at DESC LIMIT 1 OFFSET ?)`,
        MAX_QUEUE,
      );
    }
    put(patch);
  });
}

/** By key, not by count: new points may have arrived while the batch was travelling. */
export function forgetPositions(batch: QueuedPosition[], patch: Partial<Saved>): void {
  db().withTransactionSync(() => {
    for (const { recordedAt } of batch) {
      db().runSync("DELETE FROM position WHERE recorded_at = ?", recordedAt);
    }
    put(patch);
  });
}

/** Points recorded for another vehicle must never be sent as this one's. */
export function changeVehicle(vehicle: { name: string; plate: string }): void {
  const isAnother = read("vehicle")?.plate !== vehicle.plate;
  db().withTransactionSync(() => {
    if (isAnother) {
      db().runSync("DELETE FROM position");
      put({ consentAt: null, lastSentAt: null, lastFix: null, lastRecorded: null });
    }
    put({
      vehicle,
      linked: false,
      answered: [],
      rejected: false,
      failures: 0,
      failureReason: null,
      lastAttemptAt: null,
    });
  });
}
