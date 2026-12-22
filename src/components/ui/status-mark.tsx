import { cn } from "@/lib/cn";
import { VEHICLE_STATUS_LABELS, type VehicleStatus } from "@/modules/tracking/types";

// Every status has its own shape, so colour is never the only cue.
const SHAPES: Record<VehicleStatus, React.ReactNode> = {
  MOVING: <path d="M8 1.5 14 14 8 11 2 14Z" className="fill-go" />,
  STOPPED: <rect x="3" y="3" width="10" height="10" rx="1" className="fill-paint" />,
  OFFLINE: <circle cx="8" cy="8" r="5" className="fill-none stroke-ink-muted" strokeWidth="2.5" />,
  NEVER: (
    <circle
      cx="8"
      cy="8"
      r="5"
      className="fill-none stroke-line-strong"
      strokeWidth="2"
      strokeDasharray="2.6 2.6"
    />
  ),
};

export function StatusMark({
  status,
  heading,
  withLabel = false,
  className,
}: {
  status: VehicleStatus;
  /** Points the moving arrow; 0 = north. */
  heading?: number | null;
  withLabel?: boolean;
  className?: string;
}) {
  const rotation = status === "MOVING" ? (heading ?? 0) : 0;
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <svg
        viewBox="0 0 16 16"
        className="size-3.5 shrink-0"
        style={{ rotate: `${rotation}deg` }}
        role={withLabel ? undefined : "img"}
        aria-hidden={withLabel || undefined}
        aria-label={withLabel ? undefined : VEHICLE_STATUS_LABELS[status]}
      >
        {SHAPES[status]}
      </svg>
      {withLabel && VEHICLE_STATUS_LABELS[status]}
    </span>
  );
}
