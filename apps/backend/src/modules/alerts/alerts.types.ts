/** 1 perigo potencial (amarelo), 2 perigo (laranja), 3 grande perigo (vermelho). */
export type AlertLevel = 1 | 2 | 3;

export interface WeatherAlert {
  id: string;
  title: string;
  level: AlertLevel;
  /** ISO 8601 com fuso. */
  starts: string;
  ends: string;
  risks: string[];
  advice: string[];
}

export type Ring = Array<[longitude: number, latitude: number]>;

/** Um aviso com a área: cada polígono é o contorno seguido dos seus buracos. */
export interface AlertWithArea extends WeatherAlert {
  polygons: Ring[][];
}

export interface AlertsResponse {
  updatedAt: string | null;
  alerts: WeatherAlert[];
}
