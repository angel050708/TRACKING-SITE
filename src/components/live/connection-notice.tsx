"use client";

import { WifiOff } from "lucide-react";
import { useLiveStore } from "./live-store";

/** Shown only after having been connected: the first connection is just loading. */
export function ConnectionNotice() {
  const lost = useLiveStore((store) => store.ready && store.connection === "lost");
  return (
    <div role="status">
      {lost && (
        <p className="flex items-center gap-2 bg-paint-tint px-4 py-2 text-sm font-medium text-paint-ink">
          <WifiOff className="size-4 shrink-0" aria-hidden />
          Sin conexión. Los datos pueden estar desactualizados; reconectando.
        </p>
      )}
    </div>
  );
}
