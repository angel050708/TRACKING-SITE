import { Page } from "@/components/ui/page";

export default function Loading() {
  return (
    <Page title="Flota">
      <p role="status" className="text-ink-muted">
        Cargando la flota…
      </p>
    </Page>
  );
}
