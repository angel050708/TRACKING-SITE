import { PanelNav } from "@/components/layout/panel-nav";
import { AlertNotices } from "@/components/live/alert-notices";
import { ConnectionNotice } from "@/components/live/connection-notice";
import { LiveConnection } from "@/components/live/live-connection";
import { requireActor } from "@/modules/identity/session";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  return (
    <div className="flex h-dvh max-md:flex-col">
      <LiveConnection />
      <PanelNav actor={actor} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ConnectionNotice />
        <div className="relative min-h-0 flex-1">
          <main className="h-full overflow-y-auto">{children}</main>
          <AlertNotices />
        </div>
      </div>
    </div>
  );
}
