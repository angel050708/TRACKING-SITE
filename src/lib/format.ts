const kilometres = new Intl.NumberFormat("es-HN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export const formatKm = (metres: number): string => `${kilometres.format(metres / 1000)} km`;
export const formatSpeed = (kmh: number): string => `${Math.round(kmh)} km/h`;
