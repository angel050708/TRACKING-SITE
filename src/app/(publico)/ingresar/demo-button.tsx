"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/page";
import { startDemo } from "@/modules/identity/actions";

export function DemoButton() {
  const [state, enter, pending] = useActionState(startDemo, {});
  return (
    <form action={enter} className="mb-7 grid gap-2 border-b border-line pb-7">
      <Button type="submit" variant="primary" pending={pending} className="min-h-14 text-xl">
        {pending ? "Abriendo la demo…" : "Ver la demo"}
      </Button>
      <p className="text-ink-muted">
        Sin registro. Los vehículos son simulados y no se puede modificar nada.
      </p>
      {state.error && <Notice tone="error">{state.error}</Notice>}
    </form>
  );
}
