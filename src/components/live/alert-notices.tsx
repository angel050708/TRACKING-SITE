"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Plate } from "@/components/ui/plate";
import { formatSpeed } from "@/lib/format";
import { formatTime } from "@/lib/time";
import { ALERT_TYPE_LABELS, type AlertView } from "@/modules/alerts/domain";
import { useLiveStore } from "./live-store";

const DISMISS_AFTER_MS = 12_000;

function describe({ type, geofenceName, value }: AlertView): string {
  const label = ALERT_TYPE_LABELS[type];
  if (geofenceName) return `${label}: ${geofenceName}`;
  if (type === "SPEEDING" && value !== null) return `${label}: ${formatSpeed(value)}`;
  return label;
}

function AlertNotice({ alert }: { alert: AlertView }) {
  const dismiss = useLiveStore((store) => store.dismiss);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismiss(alert.id), DISMISS_AFTER_MS);
    return () => clearTimeout(timer);
  }, [held, dismiss, alert.id]);

  return (
    <li
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => setFocused(event.currentTarget.contains(event.relatedTarget))}
      className="pointer-events-auto flex items-start gap-2 rounded-lg border border-stop bg-sign py-2 pr-1 pl-3"
    >
      <Link href="/alertas" className="grid min-w-0 flex-1 gap-1 py-0.5">
        <span className="flex items-center justify-between gap-2">
          <Plate>{alert.plate}</Plate>
          <span className="text-sm text-ink-muted">{formatTime(alert.occurredAt)}</span>
        </span>
        <span className="font-semibold">{describe(alert)}</span>
      </Link>
      <button
        type="button"
        aria-label={`Descartar aviso de ${alert.plate}`}
        onClick={() => dismiss(alert.id)}
        className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-concrete"
      >
        <X className="size-4" aria-hidden />
      </button>
    </li>
  );
}

export function AlertNotices() {
  const incoming = useLiveStore((store) => store.incoming);
  return (
    <ul
      aria-live="polite"
      aria-label="Alertas nuevas"
      className="pointer-events-none absolute top-3 right-3 z-30 grid w-[min(21rem,calc(100%-1.5rem))] gap-2"
    >
      {incoming.map((alert) => (
        <AlertNotice key={alert.id} alert={alert} />
      ))}
    </ul>
  );
}
