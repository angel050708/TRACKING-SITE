"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/page";
import { formatTime } from "@/lib/time";
import {
  issueHardwareToken,
  revokeDevice,
  startPairing,
  type PairingOffer,
} from "@/modules/fleet/actions";
import type { DeviceStatus } from "@/modules/fleet/domain";
import type { ActionResult } from "@/platform/action-result";
import { ConfirmDialog } from "./confirm-dialog";

type Secret = ({ type: "code" } & PairingOffer) | { type: "token"; token: string; example: string };

type Request = "code" | "token" | "revoke";

const curlExample = (endpoint: string, token: string) =>
  [
    `curl -X POST ${endpoint} \\`,
    `  -H "Authorization: Bearer ${token}" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"positions":[{"lat":14.0818,"lng":-87.2068,"recordedAt":"${new Date().toISOString()}","speedKmh":42}]}'`,
  ].join("\n");

const REPLACE_WARNING = "El dispositivo actual deja de reportar en cuanto continúes.";

const CONFIRMATIONS = {
  code: {
    title: "Vincular otro teléfono",
    description: REPLACE_WARNING,
    confirm: "Generar código",
  },
  token: {
    title: "Generar un token nuevo",
    description: REPLACE_WARNING,
    confirm: "Generar token",
  },
  revoke: {
    title: "Revocar el dispositivo",
    description: "El dispositivo actual deja de reportar hasta que vincules otro.",
    confirm: "Revocar dispositivo",
  },
};

export function DevicePanel({ vehicleId, status }: { vehicleId: string; status: DeviceStatus }) {
  const [confirming, setConfirming] = useState<Request>();
  const [secret, setSecret] = useState<Secret>();
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  async function run(request: Request): Promise<ActionResult<unknown>> {
    if (request === "revoke") return revokeDevice(vehicleId);
    if (request === "code") {
      const result = await startPairing(vehicleId);
      if (result.ok) setSecret({ type: "code", ...result.data });
      return result;
    }
    const result = await issueHardwareToken(vehicleId);
    if (result.ok) {
      const { token, endpoint } = result.data;
      setSecret({ type: "token", token, example: curlExample(endpoint, token) });
    }
    return result;
  }

  function ask(request: Request) {
    setError(undefined);
    if (status !== "NONE") return setConfirming(request);
    startTransition(async () => {
      const result = await run(request);
      if (!result.ok) setError(result.error);
    });
  }

  function closeSecret() {
    setSecret(undefined);
    router.refresh(); // the phone may have paired while the code was on screen
  }

  return (
    <div className="mt-5 grid gap-3">
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={pending} onClick={() => ask("code")}>
          Vincular teléfono
        </Button>
        <Button disabled={pending} onClick={() => ask("token")}>
          Generar token para GPS
        </Button>
        {status !== "NONE" && (
          <Button variant="quiet" disabled={pending} onClick={() => ask("revoke")}>
            Revocar
          </Button>
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title={CONFIRMATIONS[confirming].title}
          description={CONFIRMATIONS[confirming].description}
          confirmLabel={CONFIRMATIONS[confirming].confirm}
          onConfirm={() => run(confirming)}
          onClose={() => setConfirming(undefined)}
        />
      )}
      {secret?.type === "code" && <PairingDialog offer={secret} onClose={closeSecret} />}
      {secret?.type === "token" && (
        <TokenDialog token={secret.token} example={secret.example} onClose={closeSecret} />
      )}
    </div>
  );
}

function useCopy(text: string, done: string, failure: string) {
  const [message, setMessage] = useState<string>();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(done);
    } catch {
      setMessage(failure);
    }
  };
  return { message, failed: message === failure, copy };
}

function PairingDialog({ offer, onClose }: { offer: PairingOffer; onClose: () => void }) {
  const link = `${offer.url}#${offer.code}`;
  const copying = useCopy(
    link,
    "Enlace copiado. Mándalo por mensaje al conductor.",
    "No se pudo copiar. Selecciona el enlace y cópialo a mano.",
  );

  return (
    <Dialog
      open
      onOpenChange={onClose}
      title="Vincular teléfono"
      description={`El conductor escanea el código QR o abre el enlace para instalar la app y vincularla. Vence a las ${formatTime(offer.expiresAt)} y sirve una sola vez.`}
    >
      <div className="grid justify-items-center gap-4 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- inline SVG, nothing to optimise */}
        <img
          src={`data:image/svg+xml;utf8,${encodeURIComponent(offer.qrSvg)}`}
          alt="Código QR para abrir el rastreador con este código"
          className="size-56"
        />
        <p>
          O abre <span className="font-semibold break-all">{offer.url}</span> y escribe:
        </p>
        <p className="font-condensed text-4xl font-bold tracking-[0.12em] select-all">
          {offer.code}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={copying.copy}>Copiar enlace</Button>
          <Button variant="primary" onClick={onClose}>
            Listo
          </Button>
        </div>
        <p role="status">{copying.message}</p>
        {copying.failed && <p className="font-semibold break-all select-all">{link}</p>}
      </div>
    </Dialog>
  );
}

function TokenDialog({
  token,
  example,
  onClose,
}: {
  token: string;
  example: string;
  onClose: () => void;
}) {
  const copying = useCopy(
    token,
    "Token copiado.",
    "No se pudo copiar. Selecciona el token y cópialo a mano.",
  );

  return (
    <Dialog
      open
      onOpenChange={onClose}
      title="Token para el GPS"
      description="Cópialo ahora: no se vuelve a mostrar. Si se pierde, genera otro."
    >
      <div className="grid gap-3">
        <code className="rounded-md bg-concrete p-3 break-all select-all">{token}</code>
        <Button variant="primary" className="justify-self-start" onClick={copying.copy}>
          Copiar token
        </Button>
        <p role="status">{copying.message}</p>
        <p className="font-semibold">Ejemplo de envío de una posición</p>
        <pre
          tabIndex={0}
          className="overflow-x-auto rounded-md bg-asphalt p-3 text-sm text-white select-all"
        >
          {example}
        </pre>
      </div>
    </Dialog>
  );
}
