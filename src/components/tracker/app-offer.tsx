"use client";

import { useEffect, useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { Notice } from "@/components/ui/page";
import { cn } from "@/lib/cn";
import { APP_DOWNLOAD_PATH, appIntentUrl } from "./app-link";

/** Assumed true until the server says 404, so a weak signal does not hide the download. */
function useAppPublished() {
  const [published, setPublished] = useState(true);
  useEffect(() => {
    fetch(APP_DOWNLOAD_PATH, { method: "HEAD" })
      .then((response) => setPublished(response.status !== 404))
      .catch(() => {});
  }, []);
  return published;
}

const actionClass = (primary: boolean) =>
  cn(buttonClass({ variant: primary ? "primary" : "secondary" }), "min-h-16 w-full text-xl");

type AppOfferProps = { code: string; missingApp: boolean; onUseBrowser: () => void };

export function AppOffer({ code, missingApp, onUseBrowser }: AppOfferProps) {
  const published = useAppPublished();
  const open = (
    <a
      href={appIntentUrl(code, window.location.origin)}
      className={actionClass(!missingApp || !published)}
    >
      Abrir la app
    </a>
  );

  return (
    <div className="grid gap-5">
      <h2 className="font-condensed text-3xl font-semibold">Rastrea con la pantalla apagada</h2>
      {missingApp && (
        <Notice tone="warning">
          La app no está instalada en este teléfono.
          {!published && " Todavía no se puede descargar: avisa a la oficina."}
        </Notice>
      )}

      {published ? (
        <ol className="grid list-decimal gap-6 pl-6 text-lg marker:font-bold">
          <li>
            <div className="grid gap-3">
              <p className="font-semibold">Instala la app</p>
              <a href={APP_DOWNLOAD_PATH} download className={actionClass(missingApp)}>
                Descargar la app
              </a>
              <p>
                Android te pedirá permitir instalar desde el navegador. Play Protect puede avisar
                porque la app no está en la tienda.
              </p>
            </div>
          </li>
          <li>
            <div className="grid gap-3">
              <p className="font-semibold">Vuelve a esta página y ábrela</p>
              {open}
            </div>
          </li>
        </ol>
      ) : (
        open
      )}

      <div className="border-y border-line-strong py-3 text-center">
        <p className="text-lg">Si la app te pide el código, escribe:</p>
        <p className="font-condensed text-4xl font-bold tracking-[0.12em] select-all">
          <span aria-hidden>{code}</span>
          <span className="sr-only">{[...code].join(" ")}</span>
        </p>
      </div>

      <div className="grid gap-2">
        <Button variant="quiet" className="min-h-12 text-lg underline" onClick={onUseBrowser}>
          Usar el navegador
        </Button>
        <p className="text-center text-ink-muted">
          Sin instalar nada, pero con la pantalla siempre encendida.
        </p>
      </div>
    </div>
  );
}
