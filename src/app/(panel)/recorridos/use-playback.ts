"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { DayStripData } from "@/modules/tracking/types";
import { playbackStep } from "./playback";

export const SPEEDS = [1, 10, 60] as const;
export type Speed = (typeof SPEEDS)[number];

/** A working day has a few hours of driving: at 60x each second is a minute and it fits in minutes. */
const DEFAULT_SPEED: Speed = 60;

export function usePlayback({ dayStart, drives }: DayStripData) {
  const [cursor, setCursor] = useState(drives[0]?.from ?? dayStart);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(DEFAULT_SPEED);

  const advance = useEffectEvent((elapsedMs: number) => {
    const next = playbackStep(drives, cursor, elapsedMs * speed);
    setCursor(next.at);
    if (next.done) setPlaying(false);
  });

  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function loop(time) {
      advance(Math.max(time - last, 0));
      last = time;
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  function toggle() {
    if (drives.length === 0) return;
    // Playing from the end starts the day over.
    if (!playing && cursor >= drives.at(-1)!.to) setCursor(drives[0]!.from);
    setPlaying(!playing);
  }

  return { cursor, seek: setCursor, playing, toggle, speed, setSpeed };
}
