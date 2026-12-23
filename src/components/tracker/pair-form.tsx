"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Notice } from "@/components/ui/page";
import { normalisePairingCode, PAIRING_CODE_LENGTH } from "@/modules/fleet/domain";
import { forgetPendingCode, type Link } from "./storage";

export function PairForm({
  initialCode,
  onPaired,
}: {
  initialCode: string;
  onPaired: (link: Link) => void;
}) {
  const [code, setCode] = useState(initialCode);
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function pair(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    const sent = normalisePairingCode(code);
    try {
      const response = await fetch("/api/v1/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: sent }),
      });
      const body = await response.json();
      if (response.ok || body.error?.code === "INVALID_CODE") forgetPendingCode(sent);
      if (response.ok) return onPaired(body as Link);
      setError(body.error?.message ?? "No se pudo vincular. Vuelve a probar.");
    } catch {
      setError("No hay conexión. Revisa tus datos móviles o el Wi-Fi y vuelve a probar.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={pair} className="grid gap-4">
      <h2 className="font-condensed text-3xl font-semibold">Vincular este teléfono</h2>
      <p className="text-lg">
        Escribe el código de {PAIRING_CODE_LENGTH} caracteres que te dieron.
      </p>
      <TextField
        label="Código"
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase())}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={12}
        className="min-h-16 text-center font-condensed text-4xl font-bold tracking-[0.12em]"
        required
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="primary" pending={pending} className="min-h-16 text-xl">
        {pending ? "Vinculando…" : "Vincular teléfono"}
      </Button>
    </form>
  );
}
