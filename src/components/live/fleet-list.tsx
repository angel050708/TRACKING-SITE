"use client";

import { Search } from "lucide-react";
import { memo, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { Plate } from "@/components/ui/plate";
import { StatusMark } from "@/components/ui/status-mark";
import { cn } from "@/lib/cn";
import { VEHICLE_STATUS_LABELS, vehicleStatus, type VehicleStatus } from "@/modules/tracking/types";
import { useNow } from "./clock";
import { matchesSearch, searchText, type StatusFilter } from "./fleet-filter";
import { useLiveStore } from "./live-store";
import { vehicleSummary } from "./vehicle-summary";

const STATUSES: VehicleStatus[] = ["MOVING", "STOPPED", "OFFLINE", "NEVER"];

/** The status of every vehicle, in list order; changes only when one of them does. */
export function useStatuses(): VehicleStatus[] {
  const now = useNow();
  return useLiveStore(
    useShallow((store) =>
      store.vehicleIds.map((id) => vehicleStatus(store.vehicles[id]!.state, now)),
    ),
  );
}

type RowProps = { id: string; onSelect: (vehicleId: string) => void };

const VehicleRow = memo(function VehicleRow({ id, onSelect }: RowProps) {
  const vehicle = useLiveStore((store) => store.vehicles[id]);
  const now = useNow();
  if (!vehicle) return null;
  const status = vehicleStatus(vehicle.state, now);

  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={() => onSelect(id)}
        className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-0.5 px-3 py-2.5 text-left hover:bg-concrete focus-visible:-outline-offset-2"
      >
        <Plate>{vehicle.plate}</Plate>
        <span className="truncate font-semibold">{vehicle.name}</span>
        <StatusMark status={status} heading={vehicle.state?.heading} />
        <span className="col-span-3 flex justify-between gap-3 text-sm text-ink-muted">
          <span className="truncate">{vehicle.driverName ?? "Sin conductor"}</span>
          <span className={cn("shrink-0", status === "MOVING" && "font-semibold text-asphalt")}>
            {vehicleSummary(vehicle.state, now)}
          </span>
        </span>
      </button>
    </li>
  );
});

function FilterButton({
  pressed,
  onClick,
  count,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex min-h-11 items-center gap-1.5 rounded-md border px-2.5 text-sm font-medium md:min-h-8",
        pressed ? "border-plate bg-plate-tint" : "border-line bg-sign hover:bg-concrete",
      )}
    >
      {children} <span className="font-bold">{count}</span>
    </button>
  );
}

export function FleetList({ onSelect }: { onSelect: (vehicleId: string) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const ids = useLiveStore((store) => store.vehicleIds);
  const texts = useLiveStore(
    useShallow((store) => store.vehicleIds.map((id) => searchText(store.vehicles[id]!))),
  );
  const statuses = useStatuses();

  const count = (status: VehicleStatus) => statuses.filter((each) => each === status).length;
  const visible = ids.filter(
    (_, index) =>
      (filter === "ALL" || statuses[index] === filter) && matchesSearch(texts[index]!, query),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid gap-2 border-b border-line p-3">
        <label className="relative block">
          <span className="sr-only">Buscar por placa, vehículo o conductor</span>
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Placa, vehículo o conductor"
            className="min-h-11 w-full rounded-md border border-line-strong bg-sign pr-3 pl-9 placeholder:text-ink-muted md:min-h-10"
          />
        </label>
        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
          <FilterButton
            pressed={filter === "ALL"}
            onClick={() => setFilter("ALL")}
            count={ids.length}
          >
            Todos
          </FilterButton>
          {STATUSES.filter((status) => status !== "NEVER" || count(status) > 0).map((status) => (
            <FilterButton
              key={status}
              pressed={filter === status}
              onClick={() => setFilter(status)}
              count={count(status)}
            >
              <span aria-hidden className="flex">
                <StatusMark status={status} />
              </span>
              {VEHICLE_STATUS_LABELS[status]}
            </FilterButton>
          ))}
        </div>
      </div>
      {visible.length > 0 ? (
        <ul aria-label="Vehículos" className="min-h-0 flex-1 overflow-y-auto">
          {visible.map((id) => (
            <VehicleRow key={id} id={id} onSelect={onSelect} />
          ))}
        </ul>
      ) : (
        <p className="p-6 text-center text-ink-muted">
          {ids.length === 0
            ? "Todavía no hay vehículos. Agrégalos en Flota."
            : "Ningún vehículo coincide con la búsqueda o el filtro."}
        </p>
      )}
    </div>
  );
}
