// One thing at a time, explained before Android asks. The step comes from what is really missing.
import { useState } from "react";
import { SETUP_STEPS, type Facts, type SetupStep } from "../core/status";
import {
  openAppSettings,
  requestBackgroundLocation,
  requestLocation,
  requestNoBatterySaving,
} from "../device/phone";
import { requestNotifications } from "../device/notifications";
import { read, write } from "../device/store";
import { HelpScreen } from "./help-screen";
import { Body, Button, Screen, Title } from "./parts";
import { Progress } from "./road";

type StepText = {
  title: string;
  text: string[];
  action: string;
  run: () => Promise<void> | void;
  /** The way out of an optional step. */
  skip?: string;
};

function locationStep(facts: Facts, tried: boolean): StepText {
  const isApproximate = facts.location === "approximate";
  // Android offers the change from approximate to precise only once.
  const onlyInSettings = isApproximate ? tried : facts.locationBlocked;
  const text = isApproximate
    ? ["Elegiste la ubicación aproximada. Así tu oficina te vería a varias cuadras de donde vas."]
    : ["Es para que tu oficina vea por dónde va el vehículo durante tu jornada."];
  return {
    title: "Permite tu ubicación precisa",
    text: [
      ...text,
      onlyInSettings
        ? "En los ajustes toca Permisos, luego Ubicación. Elige Permitir mientras se usa la app y enciende la ubicación precisa."
        : "En la pregunta de Android elige Precisa y Mientras se usa la app.",
    ],
    action: onlyInSettings ? "Abrir ajustes" : "Permitir ubicación",
    run: onlyInSettings ? openAppSettings : requestLocation,
  };
}

function stepText(
  step: Exclude<SetupStep, "brandHelp">,
  plate: string,
  facts: Facts,
  tried: boolean,
): StepText {
  switch (step) {
    case "consent":
      return {
        title: "Tu ubicación, solo en tu jornada",
        text: [
          `Este teléfono quedó vinculado a ${plate}. Si no es tu vehículo, avisa a tu oficina.`,
          "Tracking Conductor recoge la ubicación, la velocidad y la batería de este teléfono y las envía a tu oficina durante tu jornada, aunque la app esté cerrada o el teléfono bloqueado.",
          "Empieza cuando tocas Iniciar jornada y se corta cuando tocas Terminar jornada. Fuera de la jornada no se registra nada.",
          "Mientras se comparte verás una notificación fija.",
          "Si no estás de acuerdo, no aceptes y habla con tu oficina.",
        ],
        action: "Acepto compartirla",
        run: () => write({ consentAt: Date.now() }),
      };
    case "location":
      return locationStep(facts, tried);
    case "notifications":
      return {
        title: "Deja que la app te avise",
        text: [
          "Si el teléfono corta tu ubicación en plena jornada, te llega un aviso para volver a abrir la app.",
        ],
        action: facts.notificationsBlocked ? "Abrir ajustes" : "Permitir avisos",
        run: facts.notificationsBlocked ? openAppSettings : requestNotifications,
        skip: "Seguir sin avisos",
      };
    case "battery":
      return {
        title: "Quita el ahorro de batería",
        text: [
          "Con la pantalla apagada, Android duerme las apps y tu recorrido queda con huecos.",
          "Toca el botón y elige Permitir.",
        ],
        action: "Quitar el ahorro",
        run: requestNoBatterySaving,
        skip: tried ? "Seguir con el ahorro" : undefined,
      };
    case "background":
      return {
        title: "Para que vuelva solo",
        text: [
          "Si el teléfono cierra la app durante tu jornada, con este permiso el rastreo puede volver sin que hagas nada. Fuera de la jornada no se usa.",
          "En la pantalla que se abre elige Permitir todo el tiempo.",
        ],
        action: "Abrir el permiso",
        // Android opens it only once; after that it is in the settings, under Permisos.
        run: tried ? openAppSettings : requestBackgroundLocation,
        skip: "Ahora no",
      };
  }
}

type SetupScreenProps = {
  step: SetupStep;
  plate: string;
  facts: Facts;
  onChange: () => Promise<void>;
};

export function SetupScreen({ step, plate, facts, onChange }: SetupScreenProps) {
  const [triedStep, setTriedStep] = useState<SetupStep | null>(null);
  const [asking, setAsking] = useState(false);
  const progress = <Progress step={SETUP_STEPS.indexOf(step) + 1} total={SETUP_STEPS.length} />;

  function answer() {
    write({ answered: [...read("answered"), step] });
    void onChange();
  }

  if (step === "brandHelp") {
    return <HelpScreen header={progress} doneLabel="Listo" onDone={answer} />;
  }

  const { title, text, action, run, skip } = stepText(step, plate, facts, triedStep === step);
  async function ask() {
    setAsking(true);
    try {
      await run();
    } catch {
      // The step stays on screen: what is missing is read again from the phone.
    }
    setTriedStep(step);
    await onChange();
    setAsking(false);
  }

  return (
    <Screen
      footer={
        <>
          {skip && <Button variant="secondary" label={skip} onPress={answer} />}
          <Button label={action} disabled={asking} onPress={() => void ask()} />
        </>
      }
    >
      {progress}
      <Title>{title}</Title>
      {text.map((paragraph) => (
        <Body key={paragraph}>{paragraph}</Body>
      ))}
    </Screen>
  );
}
