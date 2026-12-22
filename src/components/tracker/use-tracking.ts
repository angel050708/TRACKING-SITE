"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  enqueue,
  nextBatch,
  outcomeOf,
  removeBatch,
  shouldRecord,
  STILL_EVERY_MS,
  toPosition,
  type QueuedPosition,
} from "./queue";
import { readQueue, writeQueue } from "./storage";

const SEND_EVERY_MS = 10_000;

export type GpsProblem = "denied" | "unavailable";

type BatteryNavigator = Navigator & { getBattery?: () => Promise<{ level: number }> };

async function batteryPercent(): Promise<number | undefined> {
  try {
    const battery = await (navigator as BatteryNavigator).getBattery?.();
    return battery && Math.round(battery.level * 100);
  } catch {
    return undefined;
  }
}

/** Keeps the screen on while `active`; the browser drops the lock whenever the page is hidden. */
function useWakeLock(active: boolean) {
  const [supported] = useState(() => "wakeLock" in navigator);
  useEffect(() => {
    if (!active || !supported) return;
    let lock: WakeLockSentinel | undefined;
    let stopped = false;
    const acquire = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) await next.release();
        else lock = next;
      } catch {
        // Battery saver can refuse; the page already asks to keep the screen on.
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", acquire);
      void lock?.release();
    };
  }, [active, supported]);
  return supported;
}

/**
 * Records the phone's position while `active` and sends whatever is queued, also after stopping.
 * `onRevoked` runs when the office no longer accepts the token.
 */
export function useTracking(token: string | null, active: boolean, onRevoked: () => void) {
  const [stored] = useState(readQueue);
  const queue = useRef(stored);
  const [pending, setPending] = useState(stored.length);
  const [speedKmh, setSpeedKmh] = useState<number | null>(null);
  const [lastSentAt, setLastSentAt] = useState<number | null>(null);
  const [problem, setProblem] = useState<GpsProblem | null>(null);
  const [rejected, setRejected] = useState(false);
  const lastRecorded = useRef<QueuedPosition | null>(null);
  const sending = useRef(false);

  const save = useCallback((next: QueuedPosition[]) => {
    queue.current = next;
    writeQueue(next);
    setPending(next.length);
  }, []);

  const send = useCallback(async () => {
    if (!token || sending.current) return;
    sending.current = true;
    try {
      while (queue.current.length > 0) {
        const batch = nextBatch(queue.current);
        const response = await fetch("/api/v1/positions", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ positions: batch }),
          signal: AbortSignal.timeout(20_000),
        });
        const outcome = outcomeOf(response.status);
        if (outcome === "revoked") onRevoked();
        if (outcome === "revoked" || outcome === "retry") return;
        save(removeBatch(queue.current, batch));
        setRejected(outcome === "rejected");
        if (outcome === "sent") setLastSentAt(Date.now());
      }
    } catch {
      // No signal: the points stay queued for the next try.
    } finally {
      sending.current = false;
    }
  }, [token, save, onRevoked]);

  useEffect(() => {
    const timer = setInterval(send, SEND_EVERY_MS);
    window.addEventListener("online", send);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", send);
    };
  }, [send]);

  useEffect(() => {
    if (!active) return;
    let stopped = false;

    async function record({ coords, timestamp }: GeolocationPosition) {
      const battery = await batteryPercent();
      if (stopped) return;
      setProblem(null);
      const position = toPosition(coords, timestamp, battery);
      setSpeedKmh(position.speedKmh ?? null);
      if (!shouldRecord(lastRecorded.current, position)) return;
      const first = !lastRecorded.current;
      lastRecorded.current = position;
      save(enqueue(queue.current, position));
      if (first) void send(); // show up on the map at once
    }

    const fail = (error: GeolocationPositionError) =>
      setProblem(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
    const options = { enableHighAccuracy: true, maximumAge: 2_000, timeout: 30_000 };

    const watch = navigator.geolocation.watchPosition(record, fail, options);
    // Some phones report nothing while parked, which would look like a lost signal.
    const heartbeat = setInterval(() => {
      if (Date.now() - (lastRecorded.current?.recordedAt ?? 0) >= STILL_EVERY_MS) {
        navigator.geolocation.getCurrentPosition(record, fail, options);
      }
    }, STILL_EVERY_MS);
    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(watch);
      clearInterval(heartbeat);
    };
  }, [active, save, send]);

  const keepsScreenOn = useWakeLock(active);
  const clearQueue = useCallback(() => save([]), [save]);

  return {
    pending,
    speedKmh,
    lastSentAt,
    problem,
    rejected,
    keepsScreenOn,
    clearQueue,
    send,
  };
}
