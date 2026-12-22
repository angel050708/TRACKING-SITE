"use client";

import { Button } from "@/components/ui/button";

export default function PanelError({ retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="grid h-full place-content-center justify-items-center gap-4 p-8">
      <p className="text-lg font-semibold">No se pudo cargar esta pantalla.</p>
      <p className="max-w-md text-center text-ink-muted">
        Revisa tu conexión e inténtalo de nuevo. Si sigue fallando, avisa al administrador.
      </p>
      <Button variant="primary" className="min-h-11" onClick={() => retry()}>
        Volver a intentar
      </Button>
    </div>
  );
}
