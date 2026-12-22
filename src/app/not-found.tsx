import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-content-center gap-4 p-6 text-center">
      <h1 className="font-condensed text-4xl font-semibold">Esta página no existe</h1>
      <p className="text-ink-muted">La dirección cambió o está mal escrita.</p>
      <ButtonLink href="/" variant="primary" className="justify-self-center">
        Ir al mapa
      </ButtonLink>
    </main>
  );
}
