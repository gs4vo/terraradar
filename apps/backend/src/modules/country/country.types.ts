export interface CountryInfo {
  source: "REST Countries";
  code: string;
  code3?: string;
  name: string;
  officialName?: string;
  flag?: string;
  capital?: string;
  population?: number;
  areaKm2?: number;
  currencies: string[];
  languages: string[];
  region?: string;
  subregion?: string;
  latitude?: number;
  longitude?: number;
}

export interface CountryProvider {
  getByCode(code: string): Promise<CountryInfo>;
}

export const COUNTRY_PROVIDER = Symbol("COUNTRY_PROVIDER");
