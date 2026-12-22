export const routeUrl = (vehicleId: string, day: string): string =>
  `/recorridos?vehiculo=${encodeURIComponent(vehicleId)}&dia=${day}`;
