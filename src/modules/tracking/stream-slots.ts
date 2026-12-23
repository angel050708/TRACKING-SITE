// Each open stream holds a socket and memory, so their number is bounded per address and in total.

const MAX_PER_ADDRESS = 10;
/** Separate pools: demo visitors can fill theirs without leaving the staff out. */
const MAX_TOTAL = { demo: 120, staff: 80 };

type Pool = keyof typeof MAX_TOTAL;

const holder = globalThis as unknown as { streamSlots?: Record<Pool, Map<string, number>> };
const pools = (holder.streamSlots ??= { demo: new Map(), staff: new Map() });

/** Takes a place for one stream; null when there is no room. Call the returned function once to free it. */
export function takeStreamSlot(address: string, pool: Pool): (() => void) | null {
  const slots = pools[pool];
  const used = slots.get(address) ?? 0;
  const total = [...slots.values()].reduce((sum, count) => sum + count, 0);
  // Without a trusted proxy everyone shares the address "direct".
  if (total >= MAX_TOTAL[pool] || (address !== "direct" && used >= MAX_PER_ADDRESS)) return null;
  slots.set(address, used + 1);

  let released = false;
  return () => {
    if (released) return;
    released = true;
    const left = slots.get(address)! - 1;
    if (left > 0) slots.set(address, left);
    else slots.delete(address);
  };
}
