import { Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page title="Geocercas">
      <p role="status" className="text-ink-muted">
        Cargando las geocercas…
      </p>
    </Page>
  );
}
