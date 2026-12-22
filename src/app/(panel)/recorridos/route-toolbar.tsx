"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { addDays } from "@/lib/time";
import { routeUrl } from "./route-url";

type RouteToolbarProps = {
  vehicles: { id: string; name: string; plate: string }[];
  vehicleId: string;
  day: string;
  today: string;
};

export function RouteToolbar({ vehicles, vehicleId, day, today }: RouteToolbarProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (url: string) => startTransition(() => router.push(url));

  return (
    <div className="flex flex-wrap items-end gap-3" aria-busy={pending}>
      <div className="min-w-56 max-sm:w-full">
        <SelectField
          label="Vehículo"
          className="max-md:min-h-11"
          value={vehicleId}
          onChange={(event) => go(routeUrl(event.target.value, day))}
        >
          {vehicles.map(({ id, name, plate }) => (
            <option key={id} value={id}>
              {name} ({plate})
            </option>
          ))}
        </SelectField>
      </div>
      <div className="flex items-end gap-1.5 max-sm:w-full">
        <ButtonLink
          href={routeUrl(vehicleId, addDays(day, -1))}
          size="icon"
          className="max-md:size-11"
          aria-label="Día anterior"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </ButtonLink>
        <div className="max-sm:flex-1">
          <TextField
            // Remounts when the day changes elsewhere, since the input keeps its own value.
            key={day}
            label="Día"
            type="date"
            className="max-md:min-h-11"
            defaultValue={day}
            max={today}
            onChange={(event) => {
              const value = event.target.value;
              if (value && value <= today) go(routeUrl(vehicleId, value));
            }}
          />
        </div>
        {day < today ? (
          <ButtonLink
            href={routeUrl(vehicleId, addDays(day, 1))}
            size="icon"
            className="max-md:size-11"
            aria-label="Día siguiente"
          >
            <ChevronRight className="size-5" aria-hidden />
          </ButtonLink>
        ) : (
          <Button size="icon" className="max-md:size-11" aria-label="Día siguiente" disabled>
            <ChevronRight className="size-5" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
