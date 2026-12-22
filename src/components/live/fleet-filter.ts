import type { LiveVehicle, VehicleStatus } from "@/modules/tracking/types";

export type StatusFilter = VehicleStatus | "ALL";

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** What a vehicle can be found by. The plate also goes without spaces, as people type it. */
export function searchText({ plate, name, driverName }: LiveVehicle): string {
  return normalize(`${plate} ${plate.replaceAll(/[\s-]/g, "")} ${name} ${driverName ?? ""}`);
}

/** Every word of the query must appear; accents and case do not matter. */
export function matchesSearch(haystack: string, query: string): boolean {
  return normalize(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}
