/** [lng, lat], the GeoJSON order used everywhere in the app. */
export type LngLat = [number, number];

export type GeofenceArea =
  { shape: "CIRCLE"; center: LngLat; radiusM: number } | { shape: "POLYGON"; ring: LngLat[] };

export type GeofenceView = {
  id: string;
  name: string;
  area: GeofenceArea;
  onEnter: boolean;
  onExit: boolean;
  active: boolean;
  /** Empty means the whole fleet. */
  vehicleIds: string[];
};
