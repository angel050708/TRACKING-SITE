// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FleetList } from "./fleet-list";
import { useLiveStore } from "./live-store";
import { liveState, vehicle } from "./test-data";

const rows = () => within(screen.getByRole("list", { name: "Vehículos" })).getAllByRole("button");

describe("FleetList", () => {
  beforeEach(() => {
    useLiveStore.getState().receive({
      type: "snapshot",
      pendingAlerts: 0,
      vehicles: [
        vehicle("a", { plate: "HAA 0001", driverName: "María Pérez", state: liveState() }),
        vehicle("b", { plate: "HBB 0002", state: liveState({ motion: "STOPPED", speedKmh: 0 }) }),
        vehicle("c", { plate: "HCC 0003" }),
      ],
    });
  });

  it("shows what matters for each status", () => {
    render(<FleetList onSelect={() => {}} />);
    const [moving, stopped, never] = rows();
    expect(moving).toHaveTextContent("40 km/h");
    expect(stopped).toHaveTextContent("Detenido hace");
    expect(never).toHaveTextContent("Sin datos aún");
  });

  it("searches ignoring accents and selects a vehicle", () => {
    const onSelect = vi.fn();
    render(<FleetList onSelect={onSelect} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "maria perez" } });
    expect(rows()).toHaveLength(1);
    fireEvent.click(rows()[0]!);
    expect(onSelect).toHaveBeenCalledWith("a");
  });

  it("filters by status and says when nothing matches", () => {
    render(<FleetList onSelect={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Detenido 1/ }));
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toHaveTextContent("HBB 0002");
    fireEvent.click(screen.getByRole("button", { name: /Sin señal 0/ }));
    expect(screen.getByText(/Ningún vehículo coincide/)).toBeInTheDocument();
  });
});
