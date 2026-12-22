"use client";

import { cn } from "@/lib/cn";
import { DAY_MS, formatTime } from "@/lib/time";
import { ALERT_TYPE_LABELS } from "@/modules/alerts/domain";
import type { DayStripData } from "@/modules/tracking/types";

const STEP_MS = 60_000;
const HOURS = [0, 3, 6, 9, 12, 15, 18, 21, 24];
const LANE_PAINT =
  "repeating-linear-gradient(90deg, var(--color-paint) 0 10px, transparent 10px 18px)";

type RoadStripProps = {
  data: DayStripData;
  /** Names the strip for screen readers, e.g. "Recorrido de HAB 1234". */
  label: string;
  /** Moment being shown; draws the position marker. */
  cursor?: number;
  /** Makes the strip a control: click, drag or arrow keys move the cursor. */
  onSeek?: (at: number) => void;
  showHours?: boolean;
  className?: string;
};

/**
 * A vehicle's day drawn as a road from 00:00 to 24:00: paved while driving, bare ground while stopped,
 * red marks where an alert happened.
 */
export function RoadStrip({
  data,
  label,
  cursor,
  onSeek,
  showHours = false,
  className,
}: RoadStripProps) {
  const dayEnd = data.dayStart + DAY_MS;
  const percent = (at: number) =>
    (Math.min(Math.max(at - data.dayStart, 0), DAY_MS) / DAY_MS) * 100;

  function seekToPointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
    onSeek?.(Math.round(data.dayStart + ratio * DAY_MS));
  }

  function seekWithKeys(event: React.KeyboardEvent) {
    const at = cursor ?? data.dayStart;
    const target = {
      ArrowLeft: at - STEP_MS,
      ArrowRight: at + STEP_MS,
      PageDown: at - 15 * STEP_MS,
      PageUp: at + 15 * STEP_MS,
      Home: data.dayStart,
      End: dayEnd,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    onSeek?.(Math.min(Math.max(target, data.dayStart), dayEnd));
  }

  const control = onSeek && {
    role: "slider",
    tabIndex: 0,
    "aria-valuemin": data.dayStart,
    "aria-valuemax": dayEnd,
    "aria-valuenow": cursor ?? data.dayStart,
    "aria-valuetext": formatTime(cursor ?? data.dayStart),
    onKeyDown: seekWithKeys,
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      seekToPointer(event);
    },
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
      if (event.buttons === 1) seekToPointer(event);
    },
  };

  return (
    <div className={cn("@container", className)}>
      <div
        role="img"
        aria-label={label}
        {...control}
        className={cn(
          "relative rounded-[3px] bg-concrete-deep",
          onSeek ? "h-11" : "h-8",
          onSeek && "cursor-ew-resize touch-none select-none",
        )}
      >
        {data.drives.map((drive) => (
          <span
            key={drive.from}
            className="absolute inset-y-0 min-w-0.5 rounded-[2px] bg-asphalt"
            style={{
              left: `${percent(drive.from)}%`,
              width: `${percent(drive.to) - percent(drive.from)}%`,
            }}
          >
            <span
              className="absolute inset-x-1 top-1/2 h-0.5 -translate-y-1/2"
              style={{ backgroundImage: LANE_PAINT }}
            />
          </span>
        ))}
        {data.alerts.map((alert) => (
          <span
            key={alert.id}
            title={`${ALERT_TYPE_LABELS[alert.type]}, ${formatTime(alert.at)}`}
            className="absolute -top-1 h-3 w-1 -translate-x-1/2 rounded-[1px] bg-stop ring-1 ring-sign"
            style={{ left: `${percent(alert.at)}%` }}
          />
        ))}
        {cursor !== undefined && (
          <span
            className="pointer-events-none absolute -inset-y-1.5 w-1 -translate-x-1/2 rounded-full bg-plate ring-2 ring-sign"
            style={{ left: `${percent(cursor)}%` }}
          />
        )}
      </div>
      {showHours && (
        <div aria-hidden className="relative mt-1.5 h-4 text-xs text-ink-muted">
          {HOURS.map((hour) => (
            <span
              key={hour}
              className={cn(
                "absolute",
                hour === 24 ? "-translate-x-full" : hour > 0 && "-translate-x-1/2",
                hour % 6 !== 0 && "hidden @lg:inline",
              )}
              style={{ left: `${(hour / 24) * 100}%` }}
            >
              {String(hour).padStart(2, "0")}:00
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
