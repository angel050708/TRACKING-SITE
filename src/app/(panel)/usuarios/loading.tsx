import { Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page title="Usuarios">
      <p role="status" className="text-ink-muted">
        Cargando…
      </p>
    </Page>
  );
}
