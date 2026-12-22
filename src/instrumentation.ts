export async function register(): Promise<void> {
  // The comparison must wrap the import so the edge bundle leaves it out.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startMaintenance } = await import("@/modules/tracking/maintenance");
    startMaintenance();
  }
}
