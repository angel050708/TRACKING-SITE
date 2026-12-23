// How to stop each brand from closing the app. Pure. Menu names change a little between versions.

export type BrandHelp = { name: string; steps: string[] };

const LOCK_IN_RECENTS =
  "En la pantalla de apps recientes, mantén presionada la app y toca el candado.";

const BRANDS: { match: RegExp; help: BrandHelp }[] = [
  {
    match: /samsung/,
    help: {
      name: "Samsung",
      steps: [
        "En los ajustes de la app, entra a Batería y elige Sin restricciones.",
        "En Ajustes del teléfono, busca Límites de uso en segundo plano.",
        "Agrega Tracking Conductor a Apps que nunca se suspenden.",
      ],
    },
  },
  {
    match: /xiaomi|redmi|poco/,
    help: {
      name: "Xiaomi, Redmi y POCO",
      steps: [
        "En los ajustes de la app, enciende Inicio automático.",
        "Entra a Ahorro de batería y elige Sin restricciones.",
        LOCK_IN_RECENTS,
      ],
    },
  },
  {
    match: /huawei|honor/,
    help: {
      name: "Huawei y Honor",
      steps: [
        "En Ajustes del teléfono, busca Inicio de aplicaciones.",
        "Apaga la gestión automática de Tracking Conductor.",
        "Deja encendidas las tres opciones que aparecen, sobre todo Ejecutar en segundo plano.",
        LOCK_IN_RECENTS,
      ],
    },
  },
  {
    match: /oppo|realme|oneplus/,
    help: {
      name: "Oppo, Realme y OnePlus",
      steps: [
        "En los ajustes de la app, entra a Uso de batería.",
        "Enciende Permitir actividad en segundo plano y Permitir inicio automático.",
        LOCK_IN_RECENTS,
      ],
    },
  },
  {
    match: /vivo|iqoo/,
    help: {
      name: "Vivo",
      steps: [
        "En Ajustes del teléfono, busca Consumo en segundo plano y permite Tracking Conductor.",
        "Busca Inicio automático y enciéndelo para la app.",
        LOCK_IN_RECENTS,
      ],
    },
  },
  {
    match: /tecno|infinix|itel/,
    help: {
      name: "Tecno e Infinix",
      steps: [
        "Abre Phone Master, busca Inicio automático y permite Tracking Conductor.",
        "En los ajustes de la app, entra a Batería y elige Sin restricciones.",
        LOCK_IN_RECENTS,
      ],
    },
  },
  {
    match: /motorola|moto/,
    help: {
      name: "Motorola",
      steps: [
        "En los ajustes de la app, entra a Batería y elige Sin restricciones.",
        "Si se sigue cerrando, apaga Batería adaptable en Ajustes, Batería.",
      ],
    },
  },
];

const GENERAL: BrandHelp = {
  name: "tu teléfono",
  steps: [
    "En los ajustes de la app, entra a Batería y elige Sin restricciones.",
    "Si aparece Inicio automático, enciéndelo.",
    "No cierres la app desde la pantalla de apps recientes.",
  ],
};

/** `brand` and `manufacturer` as the phone reports them: a POCO says it is made by Xiaomi. */
export function brandHelp(...reported: (string | null)[]): BrandHelp {
  const text = reported.join(" ").toLowerCase();
  return BRANDS.find(({ match }) => match.test(text))?.help ?? GENERAL;
}
