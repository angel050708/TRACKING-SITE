import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, GAP, type } from "./theme";

/** Content that scrolls, and the actions always at the bottom, within reach of the thumb. */
export function Screen({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>{footer}</View>
    </View>
  );
}

export function Title({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {children}
    </Text>
  );
}

export const Body = ({ children }: { children: ReactNode }) => (
  <Text style={styles.body}>{children}</Text>
);

/** The white sheet with the blue band: the vehicle's plate, and the frame where the code is typed. */
export function PlateFrame({ children }: { children: ReactNode }) {
  return (
    <View style={styles.plate}>
      <View style={styles.plateBand} />
      {children}
    </View>
  );
}

export function Plate({ children }: { children: string }) {
  return (
    <PlateFrame>
      <Text
        accessibilityLabel={`Placa ${children}`}
        adjustsFontSizeToFit
        numberOfLines={1}
        style={styles.plateText}
      >
        {children}
      </Text>
    </PlateFrame>
  );
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  size?: "normal" | "huge";
  disabled?: boolean;
};

export function Button({ label, onPress, variant = "primary", size, disabled }: ButtonProps) {
  const isPrimary = variant === "primary";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === "huge" && styles.buttonHuge,
        isPrimary ? styles.buttonPrimary : styles.buttonSecondary,
        pressed && (isPrimary ? styles.primaryPressed : styles.secondaryPressed),
        disabled && styles.buttonDisabled,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          size === "huge" && styles.buttonTextHuge,
          { color: isPrimary || disabled ? colors.sign : colors.asphalt },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** The yellow diamond of road warnings, with what is wrong and the button that fixes it. */
export function Warning({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.warning}>
      <View style={styles.warningRow}>
        <View style={styles.signBox} importantForAccessibility="no-hide-descendants">
          <View style={styles.sign} />
          <Text maxFontSizeMultiplier={1} style={styles.signMark}>
            !
          </Text>
        </View>
        <Text style={[styles.body, styles.fill]}>{text}</Text>
      </View>
      {action}
    </View>
  );
}

type SheetProps = {
  title: string;
  text: string;
  children: ReactNode;
  onCancel: () => void;
};

/** A question at the bottom of the screen. The phone's back button answers that nothing changes. */
export function Sheet({ title, text, children, onCancel }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      transparent
      animationType="slide"
      navigationBarTranslucent
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <ScrollView
          accessibilityViewIsModal
          style={styles.sheet}
          contentContainerStyle={[styles.sheetContent, { paddingBottom: insets.bottom + 16 }]}
        >
          <Title>{title}</Title>
          <Body>{text}</Body>
          <View style={styles.sheetActions}>{children}</View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.concrete },
  content: { padding: GAP, gap: GAP },
  footer: { paddingHorizontal: GAP, paddingTop: 12, gap: 12 },
  title: { ...type.title, color: colors.asphalt },
  body: { ...type.body, color: colors.asphalt },
  plate: {
    alignSelf: "flex-start",
    maxWidth: "100%",
    overflow: "hidden",
    borderWidth: 2,
    borderColor: colors.asphalt,
    borderRadius: 10,
    backgroundColor: colors.sign,
  },
  plateBand: { height: 14, backgroundColor: colors.plate },
  plateText: {
    fontFamily: "Barlow Condensed",
    fontWeight: "700",
    fontSize: 56,
    lineHeight: 64,
    letterSpacing: 2,
    paddingHorizontal: 16,
    color: colors.asphalt,
  },
  button: {
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 2,
    borderRadius: 8,
  },
  buttonHuge: { minHeight: 96 },
  buttonPrimary: { backgroundColor: colors.plate, borderColor: colors.plate },
  buttonSecondary: { backgroundColor: colors.sign, borderColor: colors.asphalt },
  primaryPressed: { backgroundColor: colors.platePressed, borderColor: colors.platePressed },
  secondaryPressed: { backgroundColor: colors.concreteDark },
  buttonDisabled: { backgroundColor: "#6B737B", borderColor: "#6B737B" },
  buttonText: { ...type.button, textAlign: "center" },
  buttonTextHuge: { fontSize: 30, lineHeight: 36 },
  warning: { gap: 12, padding: 16, backgroundColor: colors.sign },
  warningRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  signBox: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  sign: {
    position: "absolute",
    width: 32,
    height: 32,
    borderWidth: 2,
    borderColor: colors.asphalt,
    borderRadius: 4,
    backgroundColor: colors.roadYellow,
    transform: [{ rotate: "45deg" }],
  },
  signMark: { ...type.strong, fontSize: 24, color: colors.asphalt },
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(42, 48, 54, 0.7)" },
  sheet: { flexGrow: 0, backgroundColor: colors.concrete },
  sheetContent: { padding: GAP, gap: 12 },
  sheetActions: { gap: 12, paddingTop: 12 },
});
