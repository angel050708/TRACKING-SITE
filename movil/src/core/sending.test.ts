import { describe, expect, it } from "vitest";
import type { QueuedPosition } from "./queue";
import { drain, isDue, retryDelay, type Outbox } from "./sending";

/** An outbox with `count` points whose server gives `answers` in turn, then 200; each takes `takesMs`. */
function fakeOutbox(count: number, answers: (number | null)[] = [], takesMs = 0) {
  let clock = 0;
  const log: string[] = [];
  const queue = Array.from({ length: count }, (_, i): QueuedPosition => ({
    lat: 14,
    lng: -87,
    recordedAt: i * 1000,
  }));
  const outbox: Outbox = {
    now: () => clock,
    failures: () => 0,
    next: (limit) => queue.slice(0, limit),
    post: async (batch) => {
      clock += takesMs;
      log.push(`post ${batch[0]!.recordedAt / 1000}+${batch.length}`);
      return answers.length > 0 ? answers.shift()! : 200;
    },
    settled: (batch, outcome) => {
      queue.splice(0, batch.length);
      log.push(outcome);
    },
    failed: (reason) => void log.push(`failed ${reason}`),
    revoked: async () => void log.push("revoked"),
  };
  return { outbox, queue, log };
}

describe("drain", () => {
  it("empties the queue in order", async () => {
    const { outbox, queue, log } = fakeOutbox(1_100);
    await drain(outbox, 60_000);
    expect(queue).toHaveLength(0);
    expect(log).toEqual(["post 0+500", "sent", "post 500+500", "sent", "post 1000+100", "sent"]);
  });

  it.each([
    [null, "network"],
    [429, "server"],
    [503, "server"],
  ])("keeps the points when the answer is %s", async (answer, reason) => {
    const { outbox, queue, log } = fakeOutbox(600, [200, answer]);
    await drain(outbox, 60_000);
    expect(queue).toHaveLength(100);
    expect(log.at(-1)).toBe(`failed ${reason}`);
  });

  it("drops only the point at fault of a rejected batch", async () => {
    const { outbox, queue, log } = fakeOutbox(600, [400, 400, 400, 400]);
    await drain(outbox, 60_000);
    expect(queue).toHaveLength(0);
    expect(log).toEqual([
      "post 0+500",
      "post 0+63",
      "post 0+8",
      "post 0+1",
      "rejected",
      "post 1+500",
      "sent",
      "post 501+99",
      "sent",
    ]);
  });

  it("stops and keeps the points when the phone was unpaired", async () => {
    const { outbox, queue, log } = fakeOutbox(5, [401]);
    await drain(outbox, 60_000);
    expect(queue).toHaveLength(5);
    expect(log.at(-1)).toBe("revoked");
  });

  it("leaves the rest for later when time runs out", async () => {
    const { outbox, queue } = fakeOutbox(2_000, [], 6_000);
    await drain(outbox, 12_000);
    expect(queue).toHaveLength(1_000);
  });
});

describe("isDue", () => {
  it("sends every 10 s and waits longer after each failure", () => {
    expect(isDue(0, null, 0)).toBe(true);
    expect(isDue(9_999, 0, 0)).toBe(false);
    expect(isDue(10_000, 0, 0)).toBe(true);
    expect(isDue(29_999, 0, 2)).toBe(false);
    expect(isDue(30_000, 0, 2)).toBe(true);
    expect(retryDelay(50)).toBe(120_000);
  });

  it("does not wait for a clock that moved back", () => {
    expect(isDue(1_000, 500_000, 3)).toBe(true);
  });
});
