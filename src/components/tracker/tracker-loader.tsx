"use client";

import dynamic from "next/dynamic";

// Everything here depends on the phone (saved link, GPS), so there is nothing to render on the server.
export const Tracker = dynamic(() => import("./tracker-app"), {
  ssr: false,
  loading: () => (
    <p role="status" className="text-lg">
      Cargando…
    </p>
  ),
});
