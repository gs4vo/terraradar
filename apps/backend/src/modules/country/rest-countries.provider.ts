import { Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { HttpClientService } from "../../common/http/http-client.service";
import { optionalNumber, optionalString } from "../../common/utils/records";
import { CountryInfo, CountryProvider } from "./country.types";

interface RestCountryV5Name {
  common?: string;
  official?: string;
}

interface RestCountryV5Codes {
  alpha_2?: string;
  alpha_3?: string;
}

interface RestCountryV5Flag {
  emoji?: string;
  url_svg?: string;
  url_png?: string;
}

interface RestCountryV5Capital {
  name?: string;
}

interface RestCountryV5Area {
  kilometers?: number;
}

interface RestCountryV5Currency {
  code?: string;
  name?: string;
  symbol?: string;
}

interface RestCountryV5Language {
  name?: string;
}

interface RestCountryV5Coordinates {
  lat?: number;
  lng?: number;
}

interface RestCountryV5 {
  codes?: RestCountryV5Codes;
  names?: RestCountryV5Name;
  flag?: RestCountryV5Flag;
  capitals?: RestCountryV5Capital[];
  population?: number;
  area?: RestCountryV5Area;
  currencies?: RestCountryV5Currency[];
  languages?: RestCountryV5Language[];
  region?: string;
  subregion?: string;
  coordinates?: RestCountryV5Coordinates;
}

interface RestCountriesV5Response {
  data?: {
    _demo?: unknown;
    objects?: RestCountryV5[];
  };
  errors?: Array<{ message?: string }>;
}

@Injectable()
export class RestCountriesProvider implements CountryProvider {
  private readonly apiKey?: string;

  constructor(
    private readonly http: HttpClientService,
    config: ConfigService
  ) {
    this.apiKey = config.get<string>("RESTCOUNTRIES_API_KEY");
  }

  async getByCode(code: string): Promise<CountryInfo> {
    if (!this.apiKey) {
      throw new ServiceUnavailableException("A chave da API REST Countries é obrigatória");
    }

    const url = new URL(`https://api.restcountries.com/countries/v5/codes.alpha_2/${encodeURIComponent(code)}`);

    const response = await this.http.getJson<RestCountriesV5Response>(url.toString(), {
      timeoutMs: 7000,
      headers: {
        Authorization: `Bearer ${this.apiKey}`
      }
    });
    if (response.data?._demo) {
      throw new ServiceUnavailableException("A chave de demonstração da REST Countries não fornece os dados reais solicitados");
    }

    const country = response.data?.objects?.[0];
    if (!country) {
      throw new NotFoundException("País não encontrado");
    }

    return normalizeCountry(country);
  }
}

function normalizeCountry(country: RestCountryV5): CountryInfo {
  const commonName = optionalString(country.names?.common);
  const code = optionalString(country.codes?.alpha_2);
  if (!commonName || !code) {
    throw new NotFoundException("País não encontrado");
  }

  const currencies = (country.currencies ?? [])
    .map((value) => {
      const currencyCode = optionalString(value.code);
      const name = optionalString(value.name);
      const symbol = optionalString(value.symbol);
      return [currencyCode, name, symbol ? `(${symbol})` : undefined].filter(Boolean).join(" ");
    })
    .filter((value) => value.length > 0);

  const languages = (country.languages ?? []).flatMap((language) => {
    const name = optionalString(language.name);
    return name ? [name] : [];
  });

  return {
    source: "REST Countries",
    code,
    code3: optionalString(country.codes?.alpha_3),
    name: commonName,
    officialName: optionalString(country.names?.official),
    flag:
      optionalString(country.flag?.emoji) ??
      optionalString(country.flag?.url_svg) ??
      optionalString(country.flag?.url_png),
    capital: country.capitals?.[0]?.name,
    population: optionalNumber(country.population),
    areaKm2: optionalNumber(country.area?.kilometers),
    currencies,
    languages,
    region: optionalString(country.region),
    subregion: optionalString(country.subregion),
    latitude: optionalNumber(country.coordinates?.lat),
    longitude: optionalNumber(country.coordinates?.lng)
  };
}
