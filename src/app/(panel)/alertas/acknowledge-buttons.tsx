"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/page";
import { acknowledgeAlertAction, acknowledgeAllAction } from "@/modules/alerts/actions";
import type { ActionResult } from "@/platform/action-result";

function useAcknowledge(action: () => Promise<ActionResult>, onDone?: () => void) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const run = () =>
    startTransition(async () => {
      const result = await action();
      setError(result.ok ? undefined : result.error);
      if (result.ok) onDone?.();
    });
  return { pending, error, run };
}

export function AcknowledgeOne({ id, label }: { id: string; label: string }) {
  const { pending, error, run } = useAcknowledge(() => acknowledgeAlertAction({ id }));
  return (
    <>
      <Button size="sm" pending={pending} onClick={run} aria-label={`Atender: ${label}`}>
        Atender
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-sm text-stop">
          {error}
        </p>
      )}
    </>
  );
}

export function AcknowledgeAll({
  count,
  params,
  until,
}: {
  count: number;
  params: Record<string, string>;
  until: number;
}) {
  const [open, setOpen] = useState(false);
  const { pending, error, run } = useAcknowledge(
    () => acknowledgeAllAction({ params, until }),
    () => setOpen(false),
  );
  const alerts = count === 1 ? "1 alerta" : `${count} alertas`;
  return (
    <>
      <Button variant="primary" onClick={() => setOpen(true)}>
        Atender todas
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`¿Atender ${alerts}?`}
        description="Se marcan las pendientes que coinciden con el filtro actual, hasta el momento en que abriste esta página. Las que lleguen después quedan pendientes."
      >
        {error && <Notice tone="error">{error}</Notice>}
        <div className="mt-4 flex justify-end gap-2">
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="primary" pending={pending} onClick={run}>
            Atender {alerts}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
