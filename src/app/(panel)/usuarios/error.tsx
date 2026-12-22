"use client";

import { Button } from "@/components/ui/button";
import { EmptyState, Page } from "@/components/ui/page";

export default function UsersError({ retry }: { retry: () => void }) {
  return (
    <Page title="Usuarios">
      <EmptyState
        title="No se pudo abrir esta sección"
        action={<Button onClick={retry}>Reintentar</Button>}
      >
        Solo un administrador puede ver los usuarios. Si lo eres, revisa tu conexión y reintenta.
      </EmptyState>
    </Page>
  );
}
