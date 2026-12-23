import { useEffect, useRef, useState } from "react";
import { BackHandler, StatusBar, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { nextStep, type Snapshot, type Vehicle } from "./core/status";
import { flush, syncRetryTask } from "./device/outbox";
import { pair } from "./device/pairing";
import { resumeShift, startUpdates, stopShift } from "./device/shift";
import { write } from "./device/store";
import { HelpScreen } from "./ui/help-screen";
import { HomeScreen } from "./ui/home-screen";
import { useOnForeground, usePairingLink, usePhoneState } from "./ui/hooks";
import { LINK_PROBLEMS, lossText, PAIR_PROBLEMS, PairScreen } from "./ui/pair-screen";
import { Button, Sheet } from "./ui/parts";
import { SetupScreen } from "./ui/setup-screen";
import { colors } from "./ui/theme";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" />
      <Main />
    </SafeAreaProvider>
  );
}

function Main() {
  const { state, facts, now, refresh } = usePhoneState();
  const [link, clearLink] = usePairingLink();
  const [view, setView] = useState<"home" | "help" | "changeVehicle">("home");
  const [interruptedAt, setInterruptedAt] = useState<number | null>(null);

  useOnForeground(() => {
    void (async () => {
      setInterruptedAt(await resumeShift().catch(() => null));
      await flush({ now: true, budgetMs: 60_000 });
      await syncRetryTask();
    })().catch(() => undefined);
  });

  // Android does not deliver locations asked for while they were off or not allowed: ask again.
  const canLocate = facts ? facts.locationOn && facts.location !== "none" : null;
  const couldLocate = useRef(canLocate);
  useEffect(() => {
    const cameBack = couldLocate.current === false && canLocate === true;
    couldLocate.current = canLocate;
    if (cameBack && state.shiftStartedAt !== null) void startUpdates().catch(() => undefined);
  }, [canLocate, state.shiftStartedAt]);

  useEffect(() => {
    if (view === "home") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setView("home");
      return true;
    });
    return () => subscription.remove();
  }, [view]);

  if (!facts) return <View style={{ flex: 1, backgroundColor: colors.concrete }} />;

  const linkCode = link && "code" in link ? link.code : null;
  const linkProblem = link && "problem" in link ? LINK_PROBLEMS[link.problem] : null;
  const { vehicle } = state;

  function backHome() {
    clearLink();
    setView("home");
    void refresh();
  }

  // A link that arrives on a paired phone always asks first, also from the screen to change vehicle.
  if (!vehicle || !state.linked || (view === "changeVehicle" && !linkCode)) {
    return (
      <PairScreen
        linkCode={linkCode}
        linkProblem={linkProblem}
        plate={vehicle?.plate ?? null}
        linked={state.linked}
        pending={state.pending}
        onPaired={backHome}
        onCancel={vehicle && state.linked ? backHome : undefined}
      />
    );
  }

  const onShift = state.shiftStartedAt !== null;
  const step = onShift ? null : nextStep(state, facts);

  function screen(known: Vehicle) {
    if (view === "help") {
      return (
        <HelpScreen
          doneLabel="Volver"
          onDone={() => setView("home")}
          onChangeVehicle={onShift ? undefined : () => setView("changeVehicle")}
        />
      );
    }
    if (step) {
      return <SetupScreen step={step} plate={known.plate} facts={facts!} onChange={refresh} />;
    }
    return (
      <HomeScreen
        state={state}
        vehicle={known}
        facts={facts!}
        now={now}
        interruptedAt={interruptedAt}
        onChange={refresh}
        onHelp={() => setView("help")}
      />
    );
  }

  return (
    <>
      {screen(vehicle)}
      {linkCode && (
        <ReplaceSheet
          key={linkCode}
          code={linkCode}
          state={state}
          plate={vehicle.plate}
          onClose={backHome}
        />
      )}
      {linkProblem && (
        <Sheet title="Ese enlace no sirve" text={linkProblem} onCancel={clearLink}>
          <Button label="Entendido" onPress={clearLink} />
        </Sheet>
      )}
    </>
  );
}

type ReplaceSheetProps = { code: string; state: Snapshot; plate: string; onClose: () => void };

/** A link arrived on a phone that already has a vehicle: nothing changes unless the driver says so. */
function ReplaceSheet({ code, state, plate, onClose }: ReplaceSheetProps) {
  const [working, setWorking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const onShift = state.shiftStartedAt !== null;

  async function replace() {
    setWorking(true);
    setProblem(null);
    try {
      if (onShift) await stopShift();
      const failed = await pair(code);
      if (!failed) return onClose();
      setProblem(PAIR_PROBLEMS[failed]);
    } catch {
      setProblem(PAIR_PROBLEMS.server);
    }
    setWorking(false);
  }

  function keep() {
    if (working) return;
    write({ handledCode: code });
    onClose();
  }

  const text = onShift
    ? `Estás en jornada con ${plate}. Para usar el código nuevo primero se termina.`
    : `Este teléfono ya rastrea a ${plate}.${lossText(state.pending)}`;
  const action = onShift ? "Terminar jornada y vincular" : "Vincular con el código nuevo";
  return (
    <Sheet title="¿Vincular de nuevo?" text={problem ?? text} onCancel={keep}>
      <Button
        label={working ? "Vinculando" : action}
        disabled={working}
        onPress={() => void replace()}
      />
      <Button variant="secondary" label="Dejarlo como está" disabled={working} onPress={keep} />
    </Sheet>
  );
}
