import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Linking } from "react-native";
import { parseLink } from "../core/link";
import type { Facts, Snapshot } from "../core/status";
import { APP_HOST } from "../device/api";
import { flush } from "../device/outbox";
import { readFacts } from "../device/phone";
import { read, readSnapshot } from "../device/store";

/** Runs `work` now, each time the app comes to the front and every `everyMs` while it is there. */
function useWhileVisible(work: () => void, everyMs: number) {
  const latest = useRef(work);
  useEffect(() => {
    latest.current = work;
  });
  useEffect(() => {
    const run = () => {
      if (AppState.currentState === "active") latest.current();
    };
    run();
    const timer = setInterval(run, everyMs);
    const subscription = AppState.addEventListener("change", run);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [everyMs]);
}

/** Reads the state the location task leaves in SQLite, and sends what is waiting when it is time. */
export function usePhoneState() {
  const [state, setState] = useState<Snapshot>(readSnapshot);
  const [facts, setFacts] = useState<Facts | null>(null);
  const [now, setNow] = useState(Date.now);

  const refresh = useCallback(async () => {
    setState(readSnapshot());
    setNow(Date.now());
    // A setting that could not be read keeps its last known value.
    await readFacts()
      .then(setFacts)
      .catch(() => undefined);
  }, []);

  useWhileVisible(() => {
    setState(readSnapshot());
    setNow(Date.now());
    void flush();
  }, 1_000);
  useWhileVisible(() => void refresh(), 3_000);

  return { state, facts, now, refresh };
}

/** `run` on opening the app and each time it comes back to the front. */
export function useOnForeground(run: () => void) {
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });
  useEffect(() => {
    latest.current();
    const subscription = AppState.addEventListener("change", (status) => {
      if (status === "active") latest.current();
    });
    return () => subscription.remove();
  }, []);
}

/** The pairing link that opened the app or that arrived while it was open. */
export function usePairingLink() {
  const [link, setLink] = useState<ReturnType<typeof parseLink>>(null);
  useEffect(() => {
    void Linking.getInitialURL().then((url) => {
      const initial = url ? parseLink(url, APP_HOST) : null;
      // Reopening from recent apps gives the same link again: that code was already dealt with.
      if (initial && "code" in initial && initial.code === read("handledCode")) return;
      setLink((current) => current ?? initial);
    });
    const subscription = Linking.addEventListener("url", ({ url }) => {
      const next = parseLink(url, APP_HOST);
      if (next) setLink(next);
    });
    return () => subscription.remove();
  }, []);
  return [link, useCallback(() => setLink(null), [])] as const;
}
