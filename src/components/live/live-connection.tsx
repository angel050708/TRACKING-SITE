"use client";

import { useEffect } from "react";
import type { LiveEvent } from "@/modules/tracking/types";
import { useLiveStore } from "./live-store";

const RETRY_MS = 10_000;

/** Keeps the panel's single live stream open and feeds the store. Renders nothing. */
export function LiveConnection() {
  useEffect(() => {
    const { receive, setConnection } = useLiveStore.getState();
    let source: EventSource;
    let retry: ReturnType<typeof setTimeout> | undefined;

    function connect() {
      source = new EventSource("/api/live");
      source.onmessage = (message) => receive(JSON.parse(message.data) as LiveEvent);
      source.onerror = () => {
        setConnection("lost");
        // The browser retries dropped connections by itself, but gives up after an HTTP error.
        if (source.readyState === EventSource.CLOSED) retry = setTimeout(connect, RETRY_MS);
      };
    }

    connect();
    return () => {
      clearTimeout(retry);
      source.close();
    };
  }, []);

  return null;
}
