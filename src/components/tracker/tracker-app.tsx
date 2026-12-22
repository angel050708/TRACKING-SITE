"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/page";
import { Plate } from "@/components/ui/plate";
import { formatTime } from "@/lib/time";
import { normalisePairingCode } from "@/modules/fleet/domain";
import { PairForm } from "./pair-form";
import { readLink, writeLink, type Link } from "./storage";
import { useTracking } from "./use-tracking";

const codeInAddress = () => normalisePairingCode(window.location.hash.slice(1));

export default function TrackerApp() {
  const [link, setLink] = useState(readLink);
  /** A code from the QR, or "" to type one. Null while not pairing. */
  const [code, setCode] = useState<string | null>(
    () => codeInAddress() || (readLink() ? null : ""),
  );
  const [active, setActive] = useState(false);

  const revoked = useCallback(() => {
    setActive(false);
    setLink((current) => {
      if (!current) return current;
      const next = { ...current, token: null };
      writeLink(next);
      return next;
    });
  }, []);
  const tracking = useTracking(link?.token ?? null, active, revoked);

  useEffect(() => {
    // The code is used once; it should not stay in the address bar or the history.
    const hideCode = () => {
      if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
    };
    const scannedAgain = () => {
      if (codeInAddress()) setCode(codeInAddress());
      setActive(false);
      hideCode();
    };
    hideCode();
    window.addEventListener("hashchange", scannedAgain);
    return () => window.removeEventListener("hashchange", scannedAgain);
  }, []);

  function paired(next: Link) {
    // Points recorded for another vehicle must not be sent as this one.
    if (link && link.vehicle.plate !== next.vehicle.plate) tracking.clearQueue();
    writeLink(next);
    setLink(next);
    setCode(null);
  }

  if (code !== null || !link) {
    return <PairForm initialCode={code ?? ""} onPaired={paired} />;
  }
  if (!link.token) {
    return (
      <div className="grid gap-4">
        <h2 className="font-condensed text-3xl font-semibold">Este teléfono fue desvinculado</h2>
        <p className="text-lg">
          La oficina ya no recibe la ubicación de {link.vehicle.plate}. Pide un código nuevo para
          volver a vincularlo.
        </p>
        <Button variant="primary" className="min-h-16 text-xl" onClick={() => setCode("")}>
          Vincular de nuevo
        </Button>
      </div>
    );
  }
  return (
    <Dashboard link={link} active={active} onToggle={() => setActive(!active)} {...tracking} />
  );
}

type DashboardProps = ReturnType<typeof useTracking> & {
  link: Link;
  active: boolean;
  onToggle: () => void;
};

function Dashboard({ link, active, onToggle, ...tracking }: DashboardProps) {
  const [canLocate] = useState(() => "geolocation" in navigator && window.isSecureContext);

  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-3">
        <Plate className="scale-125 origin-left">{link.vehicle.plate}</Plate>
        <span className="ml-4 text-xl font-semibold">{link.vehicle.name}</span>
      </div>

      <p role="status" className="text-2xl font-bold">
        {!active ? "Detenido" : tracking.problem ? "Sin ubicación" : "Enviando tu ubicación"}
      </p>
      {active && tracking.speedKmh !== null && (
        <p className="font-condensed leading-none font-bold">
          <span className="text-8xl">{Math.round(tracking.speedKmh)}</span>
          <span className="ml-2 text-3xl">km/h</span>
        </p>
      )}

      {!canLocate && (
        <Notice tone="error">
          Este navegador no puede usar el GPS. Abre la página con https en Chrome o Safari.
        </Notice>
      )}
      {active && tracking.problem === "denied" && (
        <Notice tone="error">
          No diste permiso de ubicación. Actívalo en los ajustes del navegador para este sitio,
          luego toca Detener e Iniciar.
        </Notice>
      )}
      {active && tracking.problem === "unavailable" && (
        <Notice tone="warning">
          No se encuentra señal de GPS. Revisa que la ubicación del teléfono esté encendida y sal a
          un lugar abierto.
        </Notice>
      )}
      {tracking.rejected && (
        <Notice tone="warning">
          La oficina rechazó algunos puntos. Revisa que la fecha y la hora del teléfono sean
          correctas.
        </Notice>
      )}

      <Button
        variant={active ? "secondary" : "primary"}
        disabled={!canLocate}
        className="min-h-20 text-2xl"
        onClick={onToggle}
      >
        {active ? "Detener recorrido" : "Iniciar recorrido"}
      </Button>

      <dl className="divide-y divide-line-strong border-y border-line-strong text-lg">
        <div className="flex justify-between gap-4 py-3">
          <dt>Último envío</dt>
          <dd className="font-bold">
            {tracking.lastSentAt ? formatTime(tracking.lastSentAt) : "Ninguno todavía"}
          </dd>
        </div>
        <div className="flex justify-between gap-4 py-3">
          <dt>Puntos por enviar</dt>
          <dd className="font-bold">{tracking.pending}</dd>
        </div>
      </dl>

      <p className="text-lg font-semibold">
        Deja esta página abierta y la pantalla encendida. Si la cierras o bloqueas el teléfono, se
        deja de registrar.
      </p>
      {!tracking.keepsScreenOn && (
        <Notice tone="warning">
          Este teléfono no permite mantener la pantalla encendida desde la página. Desactiva el
          bloqueo automático mientras manejas.
        </Notice>
      )}
    </div>
  );
}
