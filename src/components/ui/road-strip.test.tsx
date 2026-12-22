// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { dayStart } from "@/lib/time";
import { RoadStrip } from "./road-strip";

const start = dayStart("2026-12-21");
const HOUR = 3_600_000;
const data = {
  dayStart: start,
  drives: [{ from: start + 6 * HOUR, to: start + 12 * HOUR }],
  alerts: [{ id: "a", at: start + 9 * HOUR, type: "SPEEDING" as const }],
};

describe("RoadStrip", () => {
  it("places drives and alerts by local time", () => {
    const { container } = render(<RoadStrip data={data} label="Recorrido" />);
    expect(container.querySelector(".bg-asphalt")).toHaveStyle({ left: "25%", width: "25%" });
    expect(screen.getByTitle("Exceso de velocidad, 09:00")).toHaveStyle({ left: "37.5%" });
  });

  it("is a picture unless it can seek", () => {
    render(<RoadStrip data={data} label="Recorrido" />);
    expect(screen.getByRole("img", { name: "Recorrido" })).toBeInTheDocument();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("moves by minutes with the arrow keys and stays inside the day", () => {
    const onSeek = vi.fn();
    render(<RoadStrip data={data} label="Recorrido" cursor={start} onSeek={onSeek} />);
    const slider = screen.getByRole("slider", { name: "Recorrido" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(onSeek).toHaveBeenLastCalledWith(start + 60_000);
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(onSeek).toHaveBeenLastCalledWith(start);
  });
});
