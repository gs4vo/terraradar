export function formatNumber(value?: number, options: Intl.NumberFormatOptions = {}) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Indisponível";
  }

  return new Intl.NumberFormat("pt-BR", options).format(value);
}

export function formatTemperature(value?: number) {
  return typeof value === "number" ? `${Math.round(value)}°C` : "Indisponível";
}

export function formatSpeedKmh(value?: number) {
  return typeof value === "number" ? `${Math.round(value)} km/h` : "Indisponível";
}

export function formatPercent(value?: number) {
  return typeof value === "number" ? `${Math.round(value)}%` : "Indisponível";
}

export function formatCoordinates(lat: number, lon: number) {
  return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

export function formatDateTime(value?: string) {
  if (!value) {
    return "Indisponível";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Indisponível";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short"
  }).format(date);
}

export function formatRelativeTime(value?: string) {
  if (!value) {
    return "horário indisponível";
  }

  const date = new Date(value);
  const diffMs = Date.now() - date.getTime();
  if (!Number.isFinite(diffMs)) {
    return "horário indisponível";
  }

  const minutes = Math.max(0, Math.round(diffMs / 60_000));
  if (minutes < 60) {
    return `há ${minutes} min`;
  }

  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `há ${hours} h`;
  }

  return `há ${Math.round(hours / 24)} d`;
}

const eventCategoryTranslations: Record<string, string> = {
  Drought: "Seca",
  Dust: "Poeira",
  "Dust and Haze": "Poeira e névoa",
  Earthquakes: "Terremotos",
  Floods: "Enchentes",
  Landslides: "Deslizamentos",
  Manmade: "Causados pelo ser humano",
  "Sea and Lake Ice": "Gelo marinho e lacustre",
  "Severe Storms": "Tempestades severas",
  Snow: "Neve",
  "Temperature Extremes": "Temperaturas extremas",
  Volcanoes: "Vulcões",
  "Water Color": "Alteração da cor da água",
  Wildfires: "Incêndios florestais"
};

export function translateEventCategory(value: string) {
  return eventCategoryTranslations[value] ?? value;
}
