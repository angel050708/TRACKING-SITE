import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";

export function setSourceData(map: MapLibreMap, source: string, data: GeoJSON.GeoJSON): void {
  void map.getSource<GeoJSONSource>(source)?.setData(data);
}

export function removeFromMap(map: MapLibreMap, layers: string[], source: string): void {
  // When the whole map unmounts it is destroyed before its children clean up.
  if (!map.style) return;
  for (const layer of layers) if (map.getLayer(layer)) map.removeLayer(layer);
  if (map.getSource(source)) map.removeSource(source);
}

export const featureCollection = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features,
});
