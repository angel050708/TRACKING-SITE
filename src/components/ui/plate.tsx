import { cn } from "@/lib/cn";

/** A vehicle's licence plate, drawn as one: the way the app names a vehicle everywhere. */
export function Plate({ children, className }: { children: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 flex-col overflow-hidden rounded-[4px] border border-asphalt/70 bg-sign text-center align-middle",
        className,
      )}
    >
      <span aria-hidden className="h-[5px] bg-plate" />
      <span className="px-1.5 pt-px pb-0.5 font-condensed text-[0.9375rem] leading-none font-bold tracking-[0.04em] whitespace-nowrap text-asphalt">
        {children}
      </span>
    </span>
  );
}
