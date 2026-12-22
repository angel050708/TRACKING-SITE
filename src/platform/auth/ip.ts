import { isIP } from "node:net";

/** Eight 16-bit groups of an IPv6 address (expands `::` and an embedded dotted quad), or null if malformed. */
function ipv6Groups(address: string): number[] | null {
  let text = address;
  const dotted = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) {
    const octets = dotted[1]!.split(".").map(Number);
    if (octets.some((o) => o > 255)) return null;
    const hex = (a: number, b: number) => ((a << 8) | b).toString(16);
    text =
      text.slice(0, -dotted[1]!.length) +
      `${hex(octets[0]!, octets[1]!)}:${hex(octets[2]!, octets[3]!)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const groups = [...head, ...Array<string>(halves.length === 2 ? missing : 0).fill("0"), ...tail];
  const numbers = groups.map((g) => (/^[0-9a-f]{1,4}$/i.test(g) ? parseInt(g, 16) : NaN));
  return numbers.length === 8 && numbers.every((n) => !Number.isNaN(n)) ? numbers : null;
}

function compress(groups: number[]): string {
  let bestStart = -1;
  let bestLen = 0;
  for (let i = 0; i < 8;) {
    if (groups[i] !== 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < 8 && groups[j] === 0) j++;
    if (j - i > bestLen) [bestStart, bestLen] = [i, j - i];
    i = j;
  }
  const hex = (slice: number[]) => slice.map((g) => g.toString(16)).join(":");
  if (bestLen < 2) return hex(groups);
  return `${hex(groups.slice(0, bestStart))}::${hex(groups.slice(bestStart + bestLen))}`;
}

function mappedIpv4(groups: number[]): string | null {
  if (!groups.slice(0, 5).every((g) => g === 0) || groups[5] !== 0xffff) return null;
  const [hi, lo] = [groups[6]!, groups[7]!];
  return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`;
}

/** One spelling per address: IPv4-mapped IPv6 becomes IPv4, IPv6 is lowercase with the longest zero run compressed. Null if not an IP. */
export function canonicalIp(raw: string): string | null {
  const text = raw.trim().split("%")[0] ?? "";
  const version = isIP(text);
  if (version === 4) return text;
  if (version !== 6) return null;
  const groups = ipv6Groups(text);
  if (!groups) return null;
  return mappedIpv4(groups) ?? compress(groups);
}

/**
 * Key that rate limits count by: the IPv4 address, or the /64 network of an IPv6 address (a single
 * subscriber owns a whole /64, so per-address limits would be trivial to sidestep). Doubles as an `inet` value.
 */
export function ipRateKey(ip: string): string {
  const canonical = canonicalIp(ip);
  if (!canonical) throw new Error("not an IP address");
  if (isIP(canonical) === 4) return canonical;
  const groups = ipv6Groups(canonical)!;
  return `${compress([...groups.slice(0, 4), 0, 0, 0, 0])}/64`.replace(/::\/64$/, "::/64");
}
