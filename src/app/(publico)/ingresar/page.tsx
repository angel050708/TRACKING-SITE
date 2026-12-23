import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RoadStrip } from "@/components/ui/road-strip";
import { dayStart, formatTime, today } from "@/lib/time";
import { getActor } from "@/modules/identity/session";
import { getEnv } from "@/platform/env";
import { DemoButton } from "./demo-button";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

export default async function LoginPage() {
  if (await getActor()) redirect("/");
  const { DEMO_MODE } = getEnv();
  // eslint-disable-next-line react-hooks/purity -- server component, rendered once per request
  const now = Date.now();
  const start = dayStart(today());

  return (
    <main className="flex min-h-dvh flex-col bg-sign">
      <div className="flex grow flex-col justify-center px-6 py-10 sm:px-[10vw]">
        <div className="w-full max-w-sm">
          <h1 className="font-condensed text-6xl leading-[0.95] font-bold sm:text-7xl">
            Tracking Site
          </h1>
          <p className="mt-3 mb-8 text-lg text-ink-muted">
            Dónde está cada vehículo de tu flota y por dónde anduvo.
          </p>
          {DEMO_MODE && <DemoButton />}
          <LoginForm secondary={DEMO_MODE} />
        </div>
      </div>
      {/* Today as a road, paved up to this moment: the same strip the panel uses for a vehicle's day. */}
      <footer className="border-t-4 border-asphalt bg-concrete px-6 py-7 sm:px-[10vw]">
        <RoadStrip
          data={{ dayStart: start, drives: [{ from: start, to: now }], alerts: [] }}
          label={`El día de hoy, hasta las ${formatTime(now)}`}
          cursor={now}
          showHours
        />
      </footer>
    </main>
  );
}
