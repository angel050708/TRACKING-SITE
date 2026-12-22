"use client";

import { Button } from "@/components/ui/button";
import { EmptyState, Page } from "@/components/ui/page";

export default function FleetError({ retry }: { retry: () => void }) {
  return (
    <Page title="Flota">
      <EmptyState
        title="No se pudo cargar la flota"
        action={<Button onClick={retry}>Reintentar</Button>}
      >
        Revisa tu conexión y vuelve a probar.
      </EmptyState>
    </Page>
  );
}
