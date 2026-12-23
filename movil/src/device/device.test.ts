// The shift, the outbox and the pairing together, over a real SQLite. Only Android and the network are fake.
import { DatabaseSync } from "node:sqlite";
import type { LocationObject } from "expo-location";
import { beforeEach, describe, expect, it, vi } from "vitest";

const phone = vi.hoisted(() => ({
  token: null as string | null,
  serviceRunning: false,
  startFails: false,
  lastKnownAt: 0,
  notices: new Set<string>(),
}));

vi.mock("expo-sqlite", () => ({
  openDatabaseSync: () => {
    const db = new DatabaseSync(":memory:");
    return {
      execSync: (sql: string) => db.exec(sql),
      runSync: (sql: string, ...values: (string | number)[]) => db.prepare(sql).run(...values),
      getFirstSync: (sql: string, ...values: string[]) => db.prepare(sql).get(...values) ?? null,
      getAllSync: (sql: string, ...values: number[]) => db.prepare(sql).all(...values),
      withTransactionSync: (work: () => void) => {
        db.exec("BEGIN");
        work();
        db.exec("COMMIT");
      },
    };
  },
}));
vi.mock("expo-constants", () => ({ default: { expoConfig: { extra: { appHost: "sitio.hn" } } } }));
vi.mock("expo-secure-store", () => ({
  getItemAsync: async () => phone.token,
  setItemAsync: async (_: string, value: string) => void (phone.token = value),
  deleteItemAsync: async () => void (phone.token = null),
}));
vi.mock("expo-location", () => ({
  Accuracy: { High: 4 },
  hasServicesEnabledAsync: async () => true,
  getLastKnownPositionAsync: async () => ({ timestamp: phone.lastKnownAt }),
  hasStartedLocationUpdatesAsync: async () => phone.serviceRunning,
  startLocationUpdatesAsync: async () => {
    if (phone.startFails) throw new Error("in background");
    phone.serviceRunning = true;
  },
  stopLocationUpdatesAsync: async () => void (phone.serviceRunning = false),
}));
vi.mock("expo-notifications", () => ({
  AndroidImportance: { HIGH: 6 },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: "timeInterval" },
  setNotificationHandler: () => undefined,
  setNotificationChannelAsync: async () => null,
  scheduleNotificationAsync: async ({ identifier }: { identifier: string }) =>
    void phone.notices.add(identifier),
  cancelScheduledNotificationAsync: async (id: string) => void phone.notices.delete(id),
  dismissNotificationAsync: async () => undefined,
}));
vi.mock("expo-task-manager", () => ({ isTaskRegisteredAsync: async () => false }));
vi.mock("expo-background-task", () => ({}));

const { flush } = await import("./outbox");
const { pair } = await import("./pairing");
const { recordFixes, startShift, stopShift } = await import("./shift");
const { changeVehicle, countPending, nextPositions, read, savePositions, write } =
  await import("./store");

const T0 = 1_800_000_000_000;

const fixAt = (timestamp: number): LocationObject => ({
  timestamp,
  coords: {
    latitude: 14.08,
    longitude: -87.19,
    accuracy: 8,
    speed: 10,
    heading: 90,
    altitude: null,
    altitudeAccuracy: null,
  },
});

/** The server: answers each request with the next status, then 200. */
function serve(...answers: { status: number; body?: unknown }[]) {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => {
    const { status, body = {} } = answers.shift() ?? { status: 200 };
    return Response.json(body, { status, headers: { date: new Date(Date.now()).toUTCString() } });
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const paired = (plate: string) => ({
  status: 200,
  body: { token: `token of ${plate}`, vehicle: { name: "Camión", plate } },
});

beforeEach(async () => {
  vi.useFakeTimers({ now: T0, toFake: ["Date"] });
  Object.assign(phone, { serviceRunning: false, startFails: false, lastKnownAt: T0 - 60_000 });
  await stopShift();
  changeVehicle({ name: "Ninguno", plate: "NINGUNA" });
  changeVehicle({ name: "Camión", plate: "HAA 1234" });
  phone.token = "token of HAA 1234";
  write({ linked: true });
  phone.notices.clear();
});

describe("shift", () => {
  it("records nothing before it starts or after it ends", async () => {
    recordFixes([fixAt(T0)]);
    expect(countPending()).toBe(0);
    await startShift();
    recordFixes([fixAt(T0 + 3_000)]);
    await stopShift();
    recordFixes([fixAt(T0 + 6_000)]);
    expect(nextPositions(10).map((p) => p.recordedAt)).toEqual([T0 + 3_000]);
    expect(phone.serviceRunning).toBe(false);
    expect(phone.notices.size).toBe(0);
  });

  it("does not record the last known location, taken before the shift", async () => {
    await startShift();
    recordFixes([fixAt(phone.lastKnownAt), fixAt(T0 + 1_000)]);
    expect(nextPositions(10).map((p) => p.recordedAt)).toEqual([T0 + 1_000]);
  });

  it("applies the 3 s rule inside a delivery and between deliveries", async () => {
    await startShift();
    recordFixes([0, 1_000, 3_000, 6_000].map((ms) => fixAt(T0 + ms)));
    recordFixes([7_000, 9_000].map((ms) => fixAt(T0 + ms)));
    expect(nextPositions(10).map((p) => p.recordedAt - T0)).toEqual([0, 3_000, 6_000, 9_000]);
  });

  it("does not stay open when Android refuses to start it", async () => {
    phone.startFails = true;
    await expect(startShift()).rejects.toThrow();
    expect(read("shiftStartedAt")).toBeNull();
  });
});

describe("queue", () => {
  it("forgets what is over seven days old", () => {
    const old = { lat: 14, lng: -87, recordedAt: T0 - 8 * 86_400_000 };
    savePositions([old], {});
    expect(countPending()).toBe(1);
    savePositions([{ ...old, recordedAt: T0 }], {});
    expect(nextPositions(10).map((p) => p.recordedAt)).toEqual([T0]);
  });
});

describe("sending", () => {
  const point = { lat: 14, lng: -87, recordedAt: T0 };

  it("sends once although the task and the interface ask at the same time", async () => {
    savePositions([point], {});
    const fetch = serve();
    await Promise.all([flush(), flush({ now: true })]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("https://sitio.hn/api/v1/positions");
    expect(init.headers).toMatchObject({ Authorization: "Bearer token of HAA 1234" });
    expect(countPending()).toBe(0);
    expect(read("lastSentAt")).toBe(T0);
  });

  it("keeps the points and waits after a failure", async () => {
    savePositions([point], {});
    const fetch = serve({ status: 503 });
    await flush();
    await flush();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(countPending()).toBe(1);
    vi.setSystemTime(T0 + 15_000);
    await flush();
    expect(countPending()).toBe(0);
    expect(read("failures")).toBe(0);
  });

  it("ends the shift, forgets the token and tells the driver on a 401", async () => {
    await startShift();
    recordFixes([fixAt(T0)]);
    serve({ status: 401 });
    await flush();
    expect(phone).toMatchObject({ token: null, serviceRunning: false });
    expect(read("linked")).toBe(false);
    expect(read("shiftStartedAt")).toBeNull();
    expect([...phone.notices]).toEqual(["desvinculado"]);
    expect(countPending()).toBe(1);
  });

  it("notices a wrong clock from the server's answer", async () => {
    savePositions([point], {});
    vi.stubGlobal("fetch", async () =>
      Response.json({}, { headers: { date: new Date(T0 + 600_000).toUTCString() } }),
    );
    await flush();
    expect(read("clockSkewMs")).toBe(600_000);
  });
});

describe("pairing", () => {
  const point = { lat: 14, lng: -87, recordedAt: T0 };

  it("never sends one vehicle's points as another's", async () => {
    savePositions([point], {});
    const fetch = serve({ status: 503 }, paired("HBB 5678"));
    expect(await pair("ABCD2345")).toBeNull();
    expect(phone.token).toBe("token of HBB 5678");
    expect(countPending()).toBe(0);
    await flush({ now: true });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("keeps the points when it is the same vehicle", async () => {
    savePositions([point], {});
    serve({ status: 503 }, paired("HAA 1234"));
    await pair("ABCD2345");
    expect(countPending()).toBe(1);
  });

  it("changes nothing when the code does not work, and refuses during a shift", async () => {
    serve({ status: 404 });
    expect(await pair("ABCD2345")).toBe("invalid");
    expect(phone.token).toBe("token of HAA 1234");
    expect(read("linked")).toBe(true);
    await startShift();
    await expect(pair("ABCD2345")).rejects.toThrow();
  });
});
