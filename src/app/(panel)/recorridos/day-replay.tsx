"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { BaseMap } from "@/components/map/base-map";
import { boundsOf } from "@/components/map/geojson";
import type { LngLat } from "@/modules/geofences/domain";
import type { DayHistory, TrackPoint, TripView } from "@/modules/tracking/types";
import { PlaybackControls } from "./playback-controls";
import { positionAt, tripPoints } from "./playback";
import { TrackLayer } from "./track-layer";
import { TripList } from "./trip-list";
import { usePlayback } from "./use-playback";

const boundsOfPoints = (points: TrackPoint[]) =>
  boundsOf(points.map(({ lng, lat }): LngLat => [lng, lat]));

/** Space plays and pauses, unless it already means something where the focus is. */
function useSpaceKey(onPress: () => void) {
  const press = useEffectEvent(onPress);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== "Space" || event.repeat) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, select, textarea, button, a, [contenteditable]")) return;
      event.preventDefault();
      press();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}

export function DayReplay({ history }: { history: DayHistory }) {
  const playback = usePlayback(history.strip);
  const [focus, setFocus] = useState(() => boundsOfPoints(history.points));
  const position = positionAt(history.points, playback.cursor);
  useSpaceKey(playback.toggle);

  function choose(trip: TripView) {
    setFocus(boundsOfPoints(tripPoints(history.points, trip)));
    playback.seek(trip.startedAt);
  }

  return (
    <div className="flex min-h-0 flex-1 max-lg:flex-col">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <BaseMap
          label={`Recorrido de ${history.vehicle.plate} en el mapa`}
          className="h-full min-h-64 flex-1 max-lg:h-[50dvh] max-lg:flex-none"
        >
          <TrackLayer history={history} position={position} focus={focus} />
        </BaseMap>
        <PlaybackControls
          history={history}
          playback={playback}
          speedKmh={position?.speedKmh ?? 0}
        />
      </div>
      <div className="border-line bg-sign lg:w-80 lg:shrink-0 lg:overflow-y-auto lg:border-l">
        <TripList trips={history.trips} cursor={playback.cursor} onChoose={choose} />
      </div>
    </div>
  );
}
