import type { TextStyle } from "react-native";

/** The panel's palette (docs/diseno.md): plate, road sign and asphalt. */
export const colors = {
  concrete: "#EDEFF1",
  concreteDark: "#C9CED3",
  sign: "#FFFFFF",
  asphalt: "#2A3036",
  plate: "#1B4F9C",
  platePressed: "#143D7A",
  roadYellow: "#F5B800",
  red: "#C4162A",
} as const;

/** The families that app.config.ts packs into the app. */
export const type = {
  body: { fontFamily: "Barlow", fontWeight: "500", fontSize: 20, lineHeight: 28 },
  strong: { fontFamily: "Barlow", fontWeight: "700", fontSize: 20, lineHeight: 28 },
  button: { fontFamily: "Barlow", fontWeight: "700", fontSize: 22, lineHeight: 28 },
  title: { fontFamily: "Barlow Condensed", fontWeight: "700", fontSize: 40, lineHeight: 44 },
  figure: {
    fontFamily: "Barlow Condensed",
    fontWeight: "700",
    fontSize: 28,
    lineHeight: 32,
    fontVariant: ["tabular-nums"],
  },
} satisfies Record<string, TextStyle>;

export const GAP = 20;
