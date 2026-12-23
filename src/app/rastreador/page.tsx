import type { Metadata } from "next";
import { connection } from "next/server";
import { Tracker } from "@/components/tracker/tracker-loader";

export const metadata: Metadata = { title: "Rastreador" };

export default async function TrackerPage() {
  await connection(); // a prerendered page could not carry the per-request nonce
  return (
    <main className="min-h-dvh bg-sign">
      <header className="bg-asphalt px-5 py-4 text-white">
        <h1 className="font-condensed text-2xl font-semibold">Rastreador</h1>
      </header>
      <div className="mx-auto max-w-md px-5 py-6">
        <Tracker />
      </div>
    </main>
  );
}
