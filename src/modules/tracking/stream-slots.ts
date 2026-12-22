// Each open stream holds a socket and memory, so their number is bounded per address and in total.

const MAX_PER_ADDRESS = 10;
const MAX_TOTAL = 200;

const holder = globalThis as unknown as { streamSlots?: Map<string, number> };
const slots = (holder.streamSlots ??= new Map());

/** Takes a place for one stream; null when there is no room. Call the returned function once to free it. */
export function takeStreamSlot(address: string): (() => void) | null {
  const used = slots.get(address) ?? 0;
  const total = [...slots.values()].reduce((sum, count) => sum + count, 0);
  // Without a trusted proxy everyone shares the address "direct".
  if (total >= MAX_TOTAL || (address !== "direct" && used >= MAX_PER_ADDRESS)) return null;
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
