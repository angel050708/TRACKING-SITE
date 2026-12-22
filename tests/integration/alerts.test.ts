import { afterAll, beforeEach, expect, it } from "vitest";
import { parseAlertFilter, parseCursor } from "@/modules/alerts/filters";
import { countAcknowledgeable, listAlerts } from "@/modules/alerts/queries";
import { acknowledgeAlert, acknowledgeAll } from "@/modules/alerts/service";
import { getDb } from "@/platform/db";
import { resetDb } from "./reset";

let vehicleId = "";
let users: string[] = [];

beforeEach(async () => {
  await resetDb();
  const db = getDb();
  const vehicle = await db.vehicle.create({
    data: { name: "Uno", plate: "AAA 1", kind: "CAR", speedLimitKmh: 60 },
  });
  vehicleId = vehicle.id;
  users = [];
  for (const email of ["a@x.hn", "b@x.hn"]) {
    const user = await db.user.create({ data: { email, name: email, passwordHash: "-" } });
    users.push(user.id);
  }
});

afterAll(() => getDb().$disconnect());

const addAlerts = (times: number[], type: "OFFLINE" | "SPEEDING" = "OFFLINE") =>
  getDb().alert.createMany({
    data: times.map((at) => ({
      type,
      vehicleId,
      lat: 14,
      lng: -87,
      occurredAt: new Date(at),
      createdAt: new Date(at),
    })),
  });

const noon = Date.parse("2026-12-10T12:00:00-06:00");
const all = parseAlertFilter({ ver: "todas" });

it("pages through alerts that share a time without repeating or skipping", async () => {
  await addAlerts([...Array<number>(120).fill(noon), noon + 1000, noon - 1000]);
  const seen: string[] = [];
  let cursor: string | undefined;
  let pages = 0;
  do {
    const page = await listAlerts(all, parseCursor(cursor));
    seen.push(...page.alerts.map((alert) => alert.id));
    cursor = page.nextCursor;
    pages++;
  } while (cursor);
  expect(pages).toBe(3);
  expect(seen).toHaveLength(122);
  expect(new Set(seen).size).toBe(122);
});

it("filters by type, day and pending, and carries the speed limit", async () => {
  await addAlerts([noon], "SPEEDING");
  await addAlerts([noon, noon + 86_400_000]);
  const filter = parseAlertFilter({ tipo: "SPEEDING", desde: "2026-12-10", hasta: "2026-12-10" });
  const { alerts } = await listAlerts(filter);
  expect(alerts).toMatchObject([{ type: "SPEEDING", speedLimitKmh: 60 }]);
});

it("acknowledges what the filter matches, only up to when the page was loaded", async () => {
  await addAlerts([noon, noon + 1000, noon + 5000]);
  await addAlerts([noon], "SPEEDING");
  const params = { tipo: "OFFLINE" };
  const until = noon + 2000;
  expect(await countAcknowledgeable(parseAlertFilter(params), until)).toBe(2);
  expect(await acknowledgeAll(users[0]!, { params, until })).toBe(2);
  const pending = await listAlerts(parseAlertFilter({}));
  expect(pending.alerts.map((a) => [a.type, a.occurredAt])).toEqual(
    expect.arrayContaining([
      ["OFFLINE", noon + 5000],
      ["SPEEDING", noon],
    ]),
  );
  expect(pending.alerts).toHaveLength(2);
});

it("leaves alerts recorded after the page was loaded, even if they happened before", async () => {
  await getDb().alert.create({
    data: {
      type: "OFFLINE",
      vehicleId,
      lat: 14,
      lng: -87,
      occurredAt: new Date(noon - 300_000),
      createdAt: new Date(noon + 1000),
    },
  });
  expect(await acknowledgeAll(users[0]!, { params: {}, until: noon })).toBe(0);
});

it("keeps the first person when acknowledged twice", async () => {
  await addAlerts([noon]);
  const { id } = (await getDb().alert.findFirst())!;
  await acknowledgeAlert(users[0]!, { id });
  const first = await getDb().alert.findFirst();
  await acknowledgeAlert(users[1]!, { id });
  await acknowledgeAll(users[1]!, { params: {}, until: Date.now() });
  expect(await getDb().alert.findFirst()).toEqual(first);
  expect(first!.acknowledgedById).toBe(users[0]);
});
