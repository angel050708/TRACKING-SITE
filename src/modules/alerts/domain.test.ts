import { describe, expect, it } from "vitest";
import { alertPhrase, type AlertListItem } from "./domain";
import { alertSearchParams, parseAlertFilter, parseCursor } from "./filters";

const base: AlertListItem = {
  id: "1",
  type: "GEOFENCE_EXIT",
  vehicleId: "v",
  vehicleName: "Camión 1",
  plate: "HAB 1234",
  geofenceName: "Plantel Central",
  lng: 0,
  lat: 0,
  value: null,
  occurredAt: 0,
  endedAt: null,
  acknowledgedAt: null,
  acknowledgedByName: null,
  speedLimitKmh: 80,
};

describe("alertPhrase", () => {
  it.each([
    [{}, "Salió de Plantel Central"],
    [{ type: "GEOFENCE_ENTER" }, "Entró a Plantel Central"],
    [{ geofenceName: null }, "Salió de una geocerca eliminada"],
    [{ type: "SPEEDING", value: 96.4 }, "Llegó a 96 km/h, límite 80"],
    [{ type: "OFFLINE" }, "Dejó de enviar señal"],
    [{ type: "LOW_BATTERY", value: 12 }, "Batería del dispositivo al 12 %"],
  ] as const)("says what happened: %o", (changes, phrase) => {
    expect(alertPhrase({ ...base, ...changes })).toBe(phrase);
  });
});

describe("URL filters", () => {
  const vehicle = "0190c1a2-0000-7000-8000-000000000001";

  it("defaults to pending only and ignores junk", () => {
    const filter = parseAlertFilter({ vehiculo: "x", tipo: "toString", desde: "2026-02-31" });
    expect(filter).toEqual({ onlyPending: true });
  });

  it("round-trips through the URL", () => {
    const params = {
      vehiculo: vehicle,
      tipo: "SPEEDING",
      desde: "2026-12-01",
      hasta: "2026-12-02",
      ver: "todas",
    };
    expect(Object.fromEntries(alertSearchParams(parseAlertFilter(params)))).toEqual(params);
  });

  it("reads only well-formed cursors", () => {
    expect(parseCursor(`1700000000000_${vehicle}`)).toEqual({ at: 1700000000000, id: vehicle });
    expect(parseCursor("abc_def")).toBeUndefined();
    expect(parseCursor(undefined)).toBeUndefined();
  });
});
