"use client";

import {
  BellRing,
  ChartNoAxesColumn,
  Ellipsis,
  LogOut,
  MapPinned,
  Radio,
  Route,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useLiveStore } from "@/components/live/live-store";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { can, ROLE_LABELS, type Actor, type Permission } from "@/modules/identity/domain";
import { signOut } from "@/modules/identity/sign-out";

type Item = { href: string; label: string; icon: LucideIcon; permission: Permission };

const ITEMS: Item[] = [
  { href: "/", label: "En vivo", icon: Radio, permission: "fleet:read" },
  { href: "/recorridos", label: "Recorridos", icon: Route, permission: "fleet:read" },
  { href: "/alertas", label: "Alertas", icon: BellRing, permission: "fleet:read" },
  { href: "/geocercas", label: "Geocercas", icon: MapPinned, permission: "fleet:read" },
  { href: "/reportes", label: "Reportes", icon: ChartNoAxesColumn, permission: "fleet:read" },
  { href: "/flota", label: "Flota", icon: Truck, permission: "fleet:read" },
  { href: "/usuarios", label: "Usuarios", icon: Users, permission: "users:write" },
];
const ON_PHONE = 4;

const isCurrent = (href: string, pathname: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

function NavLink({ item, onNavigate }: { item: Item; onNavigate?: () => void }) {
  const current = isCurrent(item.href, usePathname());
  const pending = useLiveStore((store) => store.pendingAlerts);
  const count = item.href === "/alertas" ? pending : 0;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={cn(
        "relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-[0.8125rem] leading-none font-medium text-white/80 transition-colors duration-150 hover:bg-asphalt-soft hover:text-white focus-visible:outline-paint",
        current && "bg-asphalt-soft text-white",
      )}
    >
      {current && (
        <span
          aria-hidden
          className="absolute bg-paint max-md:inset-x-4 max-md:top-0 max-md:h-0.5 md:inset-y-2 md:left-0 md:w-0.5"
        />
      )}
      <span className="relative">
        <item.icon className="size-5" strokeWidth={1.9} aria-hidden />
        {count > 0 && (
          <span className="absolute -top-2 left-3 min-w-5 rounded-full bg-stop px-1 py-1 text-center text-xs leading-none font-bold text-white">
            {count > 99 ? "99+" : count}
            <span className="sr-only"> sin atender</span>
          </span>
        )}
      </span>
      {item.label}
    </Link>
  );
}

function Account({ actor, onNavigate }: { actor: Actor; onNavigate?: () => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <p className="px-1 text-center text-[0.8125rem] leading-tight">
        <span className="block truncate font-semibold" title={actor.email}>
          {actor.name}
        </span>
        <span className="text-white/75">{ROLE_LABELS[actor.role]}</span>
      </p>
      {can(actor.role, "account:write") && (
        <Link
          href="/usuarios/mi-clave"
          onClick={onNavigate}
          className="flex min-h-10 items-center justify-center rounded-md px-1 text-center text-[0.8125rem] leading-tight font-medium text-white/80 hover:bg-asphalt-soft hover:text-white focus-visible:outline-paint"
        >
          Cambiar contraseña
        </Link>
      )}
      <form action={signOut}>
        <button className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md text-[0.8125rem] font-medium text-white/80 hover:bg-asphalt-soft hover:text-white focus-visible:outline-paint">
          <LogOut className="size-4" aria-hidden />
          Salir
        </button>
      </form>
    </div>
  );
}

/** Side rail on wide screens, bottom bar on phones. */
export function PanelNav({ actor }: { actor: Actor }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const items = ITEMS.filter((item) => can(actor.role, item.permission));

  return (
    <>
      <nav
        aria-label="Principal"
        className="hidden w-26 shrink-0 flex-col gap-1 overflow-y-auto bg-asphalt p-2 text-white md:flex"
      >
        {items.map((item) => (
          <NavLink key={item.href} item={item} />
        ))}
        <div className="mt-auto pt-6">
          <Account actor={actor} />
        </div>
      </nav>

      <nav
        aria-label="Principal"
        className="order-last grid shrink-0 grid-cols-5 bg-asphalt px-1 pb-[env(safe-area-inset-bottom)] text-white md:hidden"
      >
        {items.slice(0, ON_PHONE).map((item) => (
          <NavLink key={item.href} item={item} />
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex min-h-12 flex-col items-center justify-center gap-1 text-[0.8125rem] leading-none font-medium text-white/80"
        >
          <Ellipsis className="size-5" aria-hidden />
          Más
        </button>
      </nav>
      <Dialog open={moreOpen} onOpenChange={setMoreOpen} title="Más secciones">
        <div className="grid gap-1 rounded-lg bg-asphalt p-2 text-white">
          {items.slice(ON_PHONE).map((item) => (
            <NavLink key={item.href} item={item} onNavigate={() => setMoreOpen(false)} />
          ))}
          <div className="border-t border-white/20 pt-3">
            <Account actor={actor} onNavigate={() => setMoreOpen(false)} />
          </div>
        </div>
      </Dialog>
    </>
  );
}
