// The pairing code and the links that carry it. Pure.

/** Same alphabet and length as src/modules/fleet/domain.ts in the panel. */
const CODE = /^[A-HJKMNP-Z2-9]{8}$/;

export const normaliseCode = (typed: string): string => typed.replace(/[\s-]/g, "").toUpperCase();

export const isPairingCode = (code: string): boolean => CODE.test(code);

export type PairingLink = { code: string } | { problem: "otherSite" | "badCode" };

/**
 * `https://SITE/rastreador#CODE` or `trackingsite://rastreador/CODE`. Null when the link carries no
 * code and only opens the app. A link never chooses the site: it must match the one compiled in.
 */
export function parseLink(url: string, appHost: string): PairingLink | null {
  const web = /^https:\/\/([^/?#]+)\/rastreador\/?(?:\?[^#]*)?#(.+)$/i.exec(url);
  const own = /^trackingsite:\/\/rastreador\/([^/?#]+)/i.exec(url);
  if (web && web[1]!.toLowerCase() !== appHost.toLowerCase()) return { problem: "otherSite" };
  const typed = web?.[2] ?? own?.[1];
  if (!typed) return null;
  const code = normaliseCode(typed);
  return isPairingCode(code) ? { code } : { problem: "badCode" };
}
