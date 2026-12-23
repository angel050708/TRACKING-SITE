// The panel's road strip, brought to the phone: paved while there is a shift, only the edges without one.
import { StyleSheet, Text, View } from "react-native";
import type { Headline } from "../core/status";
import { colors, GAP, type } from "./theme";

/** The state also has a shape: arrow moving, square still, hollow circle without signal or shift. */
function Mark({ kind }: { kind: Headline["kind"] }) {
  if (kind === "moving") return <View style={styles.arrow} />;
  if (kind === "still") return <View style={styles.square} />;
  return (
    <View
      style={[styles.ring, { borderColor: kind === "off" ? colors.asphalt : colors.roadYellow }]}
    />
  );
}

const CentreLine = () => (
  <View style={styles.centreLine}>
    {Array.from({ length: 7 }, (_, i) => (
      <View key={i} style={styles.dash} />
    ))}
  </View>
);

type RoadProps = { headline: Headline; speedKmh: number | null; hint: string };

export function Road({ headline, speedKmh, hint }: RoadProps) {
  const paved = headline.kind !== "off";
  const inTrouble = headline.kind === "noGps" || headline.kind === "saving";
  const ink = { color: paved ? colors.sign : colors.asphalt };
  return (
    <View style={[styles.road, paved ? styles.paved : styles.unpaved]}>
      <View style={styles.headline}>
        <Mark kind={headline.kind} />
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.headlineText, ink, inTrouble && { color: colors.roadYellow }]}
        >
          {headline.text}
        </Text>
      </View>
      {speedKmh !== null && (
        <Text
          accessible
          accessibilityLabel={`${Math.round(speedKmh)} kilómetros por hora`}
          maxFontSizeMultiplier={1.2}
          style={[styles.speed, ink]}
        >
          {Math.round(speedKmh)}
          <Text style={styles.unit}> km/h</Text>
        </Text>
      )}
      <Text style={[styles.hint, ink]}>{hint}</Text>
      {paved && <CentreLine />}
    </View>
  );
}

/** How much is left of the setup: one stretch of road per step. */
export function Progress({ step, total }: { step: number; total: number }) {
  return (
    <View accessible accessibilityLabel={`Paso ${step} de ${total}`} style={styles.progress}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={[styles.stretch, i < step && styles.stretchDone]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  road: { marginHorizontal: -GAP, paddingHorizontal: GAP, paddingVertical: GAP, gap: 8 },
  paved: { backgroundColor: colors.asphalt },
  unpaved: { borderTopWidth: 4, borderBottomWidth: 4, borderColor: colors.asphalt },
  headline: { flexDirection: "row", alignItems: "center", gap: 14 },
  headlineText: { ...type.title, flex: 1 },
  speed: {
    fontFamily: "Barlow Condensed",
    fontWeight: "700",
    fontSize: 112,
    lineHeight: 116,
    fontVariant: ["tabular-nums"],
  },
  unit: { fontSize: 36 },
  hint: type.body,
  arrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 14,
    borderRightWidth: 14,
    borderBottomWidth: 28,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.roadYellow,
  },
  square: { width: 26, height: 26, backgroundColor: colors.roadYellow },
  ring: { width: 28, height: 28, borderWidth: 6, borderRadius: 14 },
  centreLine: { flexDirection: "row", gap: 20, paddingTop: 16 },
  dash: { flex: 1, height: 6, backgroundColor: colors.roadYellow },
  progress: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: -GAP,
    paddingHorizontal: GAP,
    paddingVertical: 14,
    backgroundColor: colors.asphalt,
  },
  stretch: { flex: 1, height: 6, backgroundColor: "#59636D" },
  stretchDone: { backgroundColor: colors.roadYellow },
});
