"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StatusMark } from "@/components/ui/status-mark";
import { cn } from "@/lib/cn";
import { FleetList, useStatuses } from "./fleet-list";
import { useLiveStore } from "./live-store";
import { VehicleDetail } from "./vehicle-detail";

/** Collapsed bottom sheet: how many vehicles there are and what they are doing. */
function SheetSummary() {
  const statuses = useStatuses();
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className="font-semibold">{statuses.length} vehículos</span>
      {(["MOVING", "STOPPED", "OFFLINE"] as const).map((status) => (
        <span key={status} className="flex items-center gap-1.5">
          <StatusMark status={status} />
          {statuses.filter((each) => each === status).length}
        </span>
      ))}
    </p>
  );
}

type FleetPanelProps = {
  selectedId: string | null;
  following: boolean;
  onSelect: (vehicleId: string | null) => void;
  onFollowChange: (following: boolean) => void;
};

/** A column beside the map on wide screens, a bottom sheet over it on phones. */
export function FleetPanel({ selectedId, following, onSelect, onFollowChange }: FleetPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const ready = useLiveStore((store) => store.ready);
  const lost = useLiveStore((store) => store.connection === "lost");
  const selected = useLiveStore((store) => (selectedId ? store.vehicles[selectedId] : undefined));

  return (
    <aside
      aria-label="Flota"
      className={cn(
        "flex min-h-0 flex-col bg-sign md:w-[340px] md:shrink-0 md:border-r md:border-line",
        "max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:rounded-t-xl max-md:border-t max-md:border-line-strong",
        selected ? "max-md:max-h-[65%]" : expanded ? "max-md:h-[75%]" : "max-md:h-16",
      )}
    >
      {!ready ? (
        <p role="status" className="p-5 text-ink-muted">
          {lost ? "No se pudo conectar. Reintentando." : "Cargando la flota…"}
        </p>
      ) : (
        <>
          {selected && (
            <VehicleDetail
              key={selected.id}
              vehicle={selected}
              following={following}
              onFollowChange={onFollowChange}
              onClose={() => onSelect(null)}
            />
          )}
          {/* Hidden, not removed, so the search and filter survive a look at one vehicle. */}
          <div className={cn("flex min-h-0 flex-1 flex-col", selected && "hidden")}>
            <div className="flex h-16 shrink-0 items-center justify-between gap-3 px-3 md:hidden">
              <SheetSummary />
              <Button
                className="min-h-11"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? (
                  <ChevronDown className="size-4" aria-hidden />
                ) : (
                  <ChevronUp className="size-4" aria-hidden />
                )}
                {expanded ? "Ocultar" : "Ver lista"}
              </Button>
            </div>
            <div className={cn("flex min-h-0 flex-1 flex-col", !expanded && "max-md:hidden")}>
              <FleetList onSelect={onSelect} />
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
