import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  headlineOf,
  noticesOf,
  type Facts,
  type Headline,
  type NoticeKind,
  type Snapshot,
  type Vehicle,
} from "../core/status";
import { flush, syncRetryTask } from "../device/outbox";
import {
  openAppSettings,
  openClockSettings,
  openPowerSaverSettings,
  requestNoBatterySaving,
  turnLocationOn,
} from "../device/phone";
import { startShift, stopShift } from "../device/shift";
import { Button, Plate, Screen, Sheet, Warning } from "./parts";
import { Road } from "./road";
import { colors, type } from "./theme";

const NOTICES: Record<NoticeKind, { text: string; action?: string; run?: () => Promise<void> }> = {
  location: {
    text: "La app no tiene permiso de ubicación. Sin él tu oficina no ve por dónde vas.",
    action: "Dar permiso",
    run: openAppSettings,
  },
  approximate: {
    text: "La ubicación está en aproximada. Cámbiala a precisa.",
    action: "Abrir ajustes",
    run: openAppSettings,
  },
  locationOff: {
    text: "La ubicación del teléfono está apagada.",
    action: "Encender ubicación",
    run: turnLocationOn,
  },
  clock: {
    text: "La hora del teléfono está mal y tus puntos se pueden perder. Ponla en automática.",
    action: "Corregir la hora",
    run: openClockSettings,
  },
  rejected: { text: "La oficina no aceptó algunos puntos. Avísale a tu oficina." },
  battery: {
    text: "El ahorro de batería puede cortar tu recorrido con la pantalla apagada.",
    action: "Quitar el ahorro",
    run: requestNoBatterySaving,
  },
  powerSaver: {
    text: "El teléfono está en modo ahorro. Con la pantalla apagada puede cortar el GPS.",
    action: "Apagar modo ahorro",
    run: openPowerSaverSettings,
  },
  notifications: {
    text: "Los avisos están apagados. Si se corta tu ubicación no te vas a enterar.",
    action: "Encender avisos",
    run: openAppSettings,
  },
};

const HINTS: Record<Exclude<Headline["kind"], "off">, string> = {
  moving: "Puedes bloquear el teléfono.",
  still: "Puedes bloquear el teléfono.",
  noGps: "Buscando tu ubicación. Si estás bajo techo, sal a un lugar abierto.",
  saving: "Tu recorrido se guarda y se envía solo cuando vuelva la conexión.",
};

const timeOf = (at: number) =>
  new Date(at).toLocaleTimeString("es-HN", { hour: "numeric", minute: "2-digit" });

const pointsText = (count: number) => (count === 1 ? "1 punto" : `${count} puntos`);

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View accessible style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

type HomeScreenProps = {
  state: Snapshot;
  vehicle: Vehicle;
  facts: Facts;
  now: number;
  /** Since when the shift had been without a location before opening the app. */
  interruptedAt: number | null;
  onChange: () => Promise<void>;
  onHelp: () => void;
};

export function HomeScreen(props: HomeScreenProps) {
  const { state, vehicle, facts, now, interruptedAt, onChange, onHelp } = props;
  const [asking, setAsking] = useState(false);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);

  const onShift = state.shiftStartedAt !== null;
  const headline = headlineOf(state, facts, now);
  const showsSpeed = onShift && headline.kind !== "noGps";
  const offHint =
    state.pending > 0
      ? `Falta enviar ${pointsText(state.pending)}. Se envían solos cuando haya conexión.`
      : "Toca Iniciar jornada cuando salgas.";

  async function start() {
    setWorking(true);
    setFailed(false);
    try {
      await startShift();
    } catch {
      setFailed(true);
    }
    await onChange();
    setWorking(false);
    await syncRetryTask();
  }

  async function finish() {
    setAsking(false);
    setWorking(true);
    await stopShift();
    await onChange();
    setWorking(false);
    await flush({ now: true, budgetMs: 60_000 });
    await syncRetryTask();
  }

  async function fix(run: () => Promise<void>) {
    await run().catch(() => undefined);
    await onChange();
  }

  function mainButton() {
    if (onShift) {
      return (
        <Button
          size="huge"
          variant="secondary"
          label="Terminar jornada"
          disabled={working}
          onPress={() => setAsking(true)}
        />
      );
    }
    if (!facts.locationOn) {
      return (
        <Button size="huge" label="Encender ubicación" onPress={() => void fix(turnLocationOn)} />
      );
    }
    return (
      <Button size="huge" label="Iniciar jornada" disabled={working} onPress={() => void start()} />
    );
  }

  return (
    <Screen footer={mainButton()}>
      <View style={styles.vehicle}>
        <Plate>{vehicle.plate}</Plate>
        <Text style={styles.name}>{vehicle.name}</Text>
      </View>

      <Road
        headline={headline}
        speedKmh={showsSpeed ? (state.lastFix?.speedKmh ?? null) : null}
        hint={headline.kind === "off" ? offHint : HINTS[headline.kind]}
      />

      {failed && (
        <Warning text="No se pudo iniciar la jornada. Revisa el permiso de ubicación y vuelve a tocar Iniciar jornada." />
      )}
      {onShift && interruptedAt !== null && (
        <Warning
          text={`Retomamos tu jornada. Desde las ${timeOf(interruptedAt)} no hubo ubicación.`}
          action={<Button variant="secondary" label="Evitar que pase" onPress={onHelp} />}
        />
      )}
      {noticesOf(state, facts).map((kind) => {
        const { text, action, run } = NOTICES[kind];
        // Without a shift the big button already turns the location on.
        const button = action && run && (onShift || kind !== "locationOff") && (
          <Button variant="secondary" label={action} onPress={() => void fix(run)} />
        );
        return <Warning key={kind} text={text} action={button || undefined} />;
      })}

      <View>
        <Row
          label="Último envío"
          value={state.lastSentAt ? timeOf(state.lastSentAt) : "Ninguno todavía"}
        />
        <Row label="Puntos por enviar" value={String(state.pending)} />
      </View>
      <Button variant="secondary" label="Ayuda" onPress={onHelp} />

      {asking && (
        <Sheet
          title="¿Terminar tu jornada?"
          text="Tu oficina deja de ver por dónde vas."
          onCancel={() => setAsking(false)}
        >
          <Button label="Terminar jornada" onPress={() => void finish()} />
          <Button variant="secondary" label="Seguir en jornada" onPress={() => setAsking(false)} />
        </Sheet>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  vehicle: { gap: 8 },
  name: { ...type.strong, color: colors.asphalt },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#8A939B",
  },
  label: { ...type.body, color: colors.asphalt },
  value: { ...type.figure, color: colors.asphalt },
});
