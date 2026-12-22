import { Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page title="Reportes">
      <p role="status" className="text-ink-muted">
        Calculando el reporte…
      </p>
    </Page>
  );
}
