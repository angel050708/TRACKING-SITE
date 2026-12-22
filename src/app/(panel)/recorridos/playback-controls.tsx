"use client";

import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoadStrip } from "@/components/ui/road-strip";
import { cn } from "@/lib/cn";
import { formatSpeed } from "@/lib/format";
import { formatTime } from "@/lib/time";
import type { DayHistory } from "@/modules/tracking/types";
import { SPEEDS, type usePlayback } from "./use-playback";

type PlaybackControlsProps = {
  history: DayHistory;
  playback: ReturnType<typeof usePlayback>;
  speedKmh: number;
};

export function PlaybackControls({ history, playback, speedKmh }: PlaybackControlsProps) {
  const { cursor, playing, speed } = playback;
  const over = speedKmh > history.vehicle.speedLimitKmh;
  return (
    <div className="grid gap-3 border-t border-line bg-sign p-3 sm:px-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button
          variant="primary"
          className="min-h-11 min-w-28"
          disabled={history.strip.drives.length === 0}
          onClick={playback.toggle}
        >
          {playing ? (
            <Pause className="size-4" aria-hidden />
          ) : (
            <Play className="size-4" aria-hidden />
          )}
          {playing ? "Pausar" : "Reproducir"}
        </Button>
        <div role="group" aria-label="Velocidad de reproducción" className="flex gap-1">
          {SPEEDS.map((option) => (
            <Button
              key={option}
              variant={option === speed ? "primary" : "secondary"}
              className="size-11 px-0"
              aria-pressed={option === speed}
              onClick={() => playback.setSpeed(option)}
            >
              {option}x
            </Button>
          ))}
        </div>
        <p className="ml-auto flex items-baseline gap-4 font-condensed text-3xl leading-none font-semibold">
          <span>{formatTime(cursor)}</span>
          <span className={cn("min-w-24 text-right", over && "text-stop")}>
            {formatSpeed(speedKmh)}
            {over && <span className="sr-only"> sobre el límite</span>}
          </span>
        </p>
      </div>
      <RoadStrip
        data={history.strip}
        label={`Recorrido de ${history.vehicle.plate}`}
        cursor={cursor}
        onSeek={playback.seek}
        showHours
        className="py-1"
      />
    </div>
  );
}
