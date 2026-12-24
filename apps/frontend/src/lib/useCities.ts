import { useCallback, useEffect, useState } from "react";
import { cityAt } from "./api";
import { defaultCity, isSameCity } from "./cities";
import { readStored, writeStored } from "./storage";
import { City } from "./types";

const MAX_FAVOURITES = 12;

const isCity = (value: unknown): value is City => {
  const city = value as City | undefined;
  return typeof city?.name === "string" && Number.isFinite(city.latitude) && Number.isFinite(city.longitude);
};

const position = () =>
  new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Este aparelho não informa a localização."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      resolve,
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? "A localização está bloqueada para este site. Libere nas configurações do navegador ou busque a cidade pelo nome."
              : "Não foi possível descobrir onde você está. Busque a cidade pelo nome."
          )
        ),
      { timeout: 12_000, maximumAge: 10 * 60_000 }
    );
  });

export async function locate(): Promise<City> {
  const { coords } = await position();
  try {
    return { ...(await cityAt(coords.latitude, coords.longitude)), here: true };
  } catch {
    throw new Error("Não encontramos uma cidade perto de você. Busque pelo nome.");
  }
}

export function useCities() {
  const [city, setCity] = useState<City>(() => {
    const stored = readStored<unknown>("city");
    return isCity(stored) ? stored : defaultCity();
  });
  const [favourites, setFavourites] = useState<City[]>(() => {
    const stored = readStored<unknown>("favourites");
    return Array.isArray(stored) ? stored.filter(isCity) : [];
  });

  const chooseCity = useCallback((next: City) => {
    setCity(next);
    writeStored("city", next);
  }, []);

  const toggleFavourite = useCallback((target: City) => {
    setFavourites((current) => {
      const without = current.filter((item) => !isSameCity(item, target));
      const next = without.length < current.length ? without : [target, ...current].slice(0, MAX_FAVOURITES);
      writeStored("favourites", next);
      return next;
    });
  }, []);

  // Quem já liberou a localização vê a cidade onde está; ninguém recebe um pedido de permissão ao abrir.
  useEffect(() => {
    const stored = readStored<City>("city");
    if (stored && !stored.here) return;
    let active = true;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => (permission.state === "granted" ? locate() : undefined))
      .then((found) => {
        // Se a pessoa escolheu outra cidade enquanto isso, a escolha dela vale mais.
        const latest = readStored<City>("city");
        if (active && found && (!latest || latest.here)) chooseCity(found);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [chooseCity]);

  return { city, chooseCity, favourites, toggleFavourite };
}
