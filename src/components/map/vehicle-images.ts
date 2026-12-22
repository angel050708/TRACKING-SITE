import type { Map as MapLibreMap } from "maplibre-gl";
import type { VehicleStatus } from "@/modules/tracking/types";
import { MAP_COLORS } from "./colors";

const SIZE_PX = 28;
/** The shapes of `StatusMark`, in its 16-unit box. */
const VIEW_BOX = 16;
const MARGIN = 3;

type MappedStatus = Exclude<VehicleStatus, "NEVER">;

const SHAPES: Record<MappedStatus, (context: CanvasRenderingContext2D) => void> = {
  MOVING: (context) => {
    const arrow = new Path2D("M8 1.5 14 14 8 11 2 14Z");
    context.stroke(arrow);
    context.fillStyle = MAP_COLORS.go;
    context.fill(arrow);
  },
  STOPPED: (context) => {
    const square = new Path2D("M3 3h10v10H3Z");
    context.stroke(square);
    context.fillStyle = MAP_COLORS.paint;
    context.fill(square);
  },
  OFFLINE: (context) => {
    const circle = new Path2D("M13 8A5 5 0 1 1 3 8A5 5 0 1 1 13 8Z");
    context.lineWidth = 6;
    context.stroke(circle);
    context.fillStyle = MAP_COLORS.sign;
    context.fill(circle);
    context.lineWidth = 2.5;
    context.strokeStyle = MAP_COLORS.inkMuted;
    context.stroke(circle);
  },
};

function draw(status: MappedStatus, ratio: number): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.round(SIZE_PX * ratio);
  const context = canvas.getContext("2d")!;
  const scale = canvas.width / (VIEW_BOX + 2 * MARGIN);
  context.scale(scale, scale);
  context.translate(MARGIN, MARGIN);
  // White halo so the shape reads over streets.
  context.strokeStyle = MAP_COLORS.sign;
  context.lineWidth = 4;
  context.lineJoin = "round";
  SHAPES[status](context);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Adds the images `vehicle-MOVING`, `vehicle-STOPPED` and `vehicle-OFFLINE`. */
export function addVehicleImages(map: MapLibreMap): void {
  const ratio = window.devicePixelRatio || 1;
  for (const status of Object.keys(SHAPES) as MappedStatus[]) {
    const id = `vehicle-${status}`;
    if (!map.hasImage(id)) map.addImage(id, draw(status, ratio), { pixelRatio: ratio });
  }
}
