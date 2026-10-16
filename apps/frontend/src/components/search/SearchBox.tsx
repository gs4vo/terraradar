import { Loader2, MapPin, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePlaceSearch } from "../../features/search/usePlaceSearch";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useMapStore } from "../../stores/mapStore";
import { PlaceSearchResult } from "../../types/api";
import { useMapInstance } from "../map/useMapInstance";

export function SearchBox() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const debouncedQuery = useDebouncedValue(query, 450);
  const results = usePlaceSearch(debouncedQuery);
  const { map } = useMapInstance();
  const selectLocation = useMapStore((state) => state.selectLocation);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSelect = (result: PlaceSearchResult) => {
    setQuery(result.label);
    setOpen(false);
    selectLocation({
      kind: "location",
      lat: result.latitude,
      lon: result.longitude
    });

    if (!map) {
      return;
    }

    if (result.bbox && isFocusedBBox(result.bbox)) {
      map.fitBounds(
        [
          [result.bbox.west, result.bbox.south],
          [result.bbox.east, result.bbox.north]
        ],
        {
          padding: 96,
          duration: 1600,
          maxZoom: 12
        }
      );
      return;
    }

    map.flyTo({
      center: [result.longitude, result.latitude],
      zoom: 11,
      duration: 1600,
      essential: true
    });
  };

  return (
    <div ref={containerRef} className="relative w-full max-w-xl">
      <div className="flex h-11 items-center gap-2 rounded-2xl border border-white/10 bg-[#0a111d]/78 px-3 text-slate-100 shadow-2xl shadow-black/20 backdrop-blur-xl focus-within:border-cyan-300/60 focus-within:ring-2 focus-within:ring-cyan-300/20">
        <Search size={17} className="text-slate-400" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          aria-label="Pesquisar no mundo"
          placeholder="Pesquisar no mundo..."
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
        />
        {results.isFetching ? <Loader2 size={16} className="animate-spin text-signal-cyan" aria-hidden="true" /> : null}
      </div>

      {open && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-12 z-40 max-h-[55vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#0a111d]/95 text-sm text-slate-100 shadow-2xl backdrop-blur-2xl md:max-h-80">
          {results.isError ? (
            <div className="px-3 py-3 text-signal-red">Pesquisa temporariamente indisponível.</div>
          ) : null}
          {!results.isError && results.data?.length === 0 && !results.isFetching ? (
            <div className="px-3 py-3 text-slate-400">Nenhum resultado encontrado.</div>
          ) : null}
          <ul role="listbox" aria-label="Resultados da pesquisa">
            {(results.data ?? []).map((result) => (
              <li key={result.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(result)}
                  className="flex w-full items-start gap-3 px-3 py-3 text-left transition hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-signal-cyan"
                >
                  <MapPin size={16} className="mt-0.5 shrink-0 text-signal-cyan" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{primaryLabel(result.label)}</span>
                    <span className="block truncate text-xs text-slate-500">{secondaryLabel(result.label)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

function primaryLabel(label: string) {
  return label.split(",")[0] ?? label;
}

function secondaryLabel(label: string) {
  const parts = label.split(",").slice(1).join(",").trim();
  return parts || "OpenStreetMap";
}

function isFocusedBBox(bbox: PlaceSearchResult["bbox"]) {
  if (!bbox) {
    return false;
  }

  return Math.abs(bbox.north - bbox.south) <= 5 && Math.abs(bbox.east - bbox.west) <= 5;
}
