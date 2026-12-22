import { PanelNav } from "@/components/layout/panel-nav";
import { LiveConnection } from "@/components/live/live-connection";
import { requireActor } from "@/modules/identity/session";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireActor();
  return (
    <div className="flex h-dvh max-md:flex-col">
      <LiveConnection />
      <PanelNav actor={actor} />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
