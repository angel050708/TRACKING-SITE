import { Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page title="Alertas">
      <p role="status" className="text-ink-muted">
        Cargando las alertas…
      </p>
    </Page>
  );
}
