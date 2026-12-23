import { useEffect, useState } from "react";
import { StyleSheet, TextInput } from "react-native";
import { isPairingCode, normaliseCode, type PairingLink } from "../core/link";
import { pair, type PairProblem } from "../device/pairing";
import { Body, Button, PlateFrame, Screen, Title, Warning } from "./parts";
import { colors } from "./theme";

export const PAIR_PROBLEMS: Record<PairProblem, string> = {
  network: "No hay internet. Revisa tus datos o el wifi y vuelve a intentar.",
  invalid: "Ese código no sirve o ya venció. Pide uno nuevo a tu oficina.",
  tooMany: "Van muchos intentos. Espera unos minutos y vuelve a probar.",
  server: "La oficina no responde. Intenta de nuevo en un momento.",
};

export const LINK_PROBLEMS: Record<Extract<PairingLink, { problem: string }>["problem"], string> = {
  otherSite: "Ese enlace es de otro sitio. Pide el enlace a tu oficina.",
  badCode: "Ese enlace está incompleto. Pide uno nuevo o escribe el código.",
};

/** Points are never sent as another vehicle's, so the driver is told before losing them. */
export function lossText(pending: number): string {
  if (pending === 0) return "";
  const points = pending === 1 ? "Hay 1 punto" : `Hay ${pending} puntos`;
  return ` ${points} sin enviar. Si el código es de otro vehículo y no se alcanzan a enviar, se borran.`;
}

function titleOf(plate: string | null, linked: boolean): string {
  if (!plate) return "Vincula este teléfono";
  return linked ? "Cambia de vehículo" : "Este teléfono fue desvinculado";
}

type PairScreenProps = {
  /** From the link: used at once on a phone that never had a vehicle. */
  linkCode: string | null;
  linkProblem: string | null;
  /** The plate this phone has, or had before the office revoked it. */
  plate: string | null;
  linked: boolean;
  pending: number;
  onPaired: () => void;
  onCancel?: () => void;
};

export function PairScreen(props: PairScreenProps) {
  const { linkCode, linkProblem, plate, linked, pending, onPaired, onCancel } = props;
  const [typed, setTyped] = useState(linkCode ?? "");
  const [pairing, setPairing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function submit(code: string) {
    setPairing(true);
    setProblem(null);
    const failed = await pair(code).catch((): PairProblem => "server");
    setPairing(false);
    if (failed) setProblem(PAIR_PROBLEMS[failed]);
    else onPaired();
  }

  useEffect(() => {
    if (!linkCode) return;
    setTyped(linkCode);
    // With a previous vehicle there may be points to lose: the driver reads that first and taps.
    if (plate === null) void submit(linkCode);
    // Only a new link starts it by itself.
  }, [linkCode]);

  const code = normaliseCode(typed);
  const warning = problem ?? linkProblem;
  return (
    <Screen
      footer={
        <>
          <Button
            label={pairing ? "Vinculando" : "Vincular teléfono"}
            disabled={pairing || !isPairingCode(code)}
            onPress={() => void submit(code)}
          />
          {onCancel && <Button variant="secondary" label="Volver" onPress={onCancel} />}
        </>
      }
    >
      <Title>{titleOf(plate, linked)}</Title>
      {plate && (
        <Body>
          {linked
            ? `Ahora rastrea a ${plate}.`
            : `La oficina ya no recibe la ubicación de ${plate}. Pide un código nuevo.`}
          {lossText(pending)}
        </Body>
      )}
      <Body>
        Abre el enlace que te mandó tu oficina o escribe aquí el código de 8 letras y números.
      </Body>
      <PlateFrame>
        <TextInput
          accessibilityLabel="Código de vinculación"
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect={false}
          editable={!pairing}
          maxLength={11}
          onChangeText={(text) => {
            setTyped(text.toUpperCase());
            setProblem(null);
          }}
          onSubmitEditing={() => isPairingCode(code) && void submit(code)}
          placeholder="ABCD 2345"
          placeholderTextColor="#6B737B"
          returnKeyType="done"
          style={styles.input}
          value={typed}
        />
      </PlateFrame>
      {warning && <Warning text={warning} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: {
    minWidth: 270,
    minHeight: 84,
    paddingHorizontal: 16,
    fontFamily: "Barlow Condensed",
    fontWeight: "700",
    fontSize: 48,
    letterSpacing: 4,
    color: colors.asphalt,
  },
});
