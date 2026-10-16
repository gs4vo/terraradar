# Terra Radar

Terra Radar is a global geospatial monitoring platform. The first version focuses on a real-data mission-control map that answers: **what is happening in the world now?**

The MVP intentionally follows **real data or no data**. When a provider is not configured or is reserved for a later phase, the app says so instead of rendering fake aircraft, traffic, fires, or country data.

## Stack

- Frontend: React, TypeScript, Vite, MapLibre GL JS, Tailwind CSS, Lucide Icons, Zustand, TanStack Query
- Backend: Node.js, NestJS, TypeScript
- Data/cache: PostgreSQL + PostGIS, Redis
- Runtime: Docker and Docker Compose

## Architecture

```text
apps/
  frontend/
    src/components/map        MapLibre shell and map context
    src/components/layers     GeoJSON/MapLibre data layers
    src/components/panels     Layers, context, and now panels
    src/features/*            TanStack Query hooks by domain
    src/stores                Zustand UI/map state
    src/services              API client
  backend/
    src/modules/weather       Open-Meteo provider
    src/modules/earthquake    USGS provider
    src/modules/events        NASA EONET provider + now aggregation
    src/modules/search        Nominatim provider
    src/modules/country       REST Countries v5 provider
    src/modules/*             Future provider interfaces/status endpoints
docker/postgres/init.sql      PostGIS-ready tables for future saved data
```

## Implemented In Phase 1

- Monorepo workspace with frontend and backend.
- Docker Compose with frontend, backend, Postgres/PostGIS, and Redis.
- MapLibre map using OpenFreeMap/OpenStreetMap attribution.
- Collapsible Layers panel with all requested categories.
- Global search through backend-proxied Nominatim with debounce on the frontend.
- Open-Meteo weather endpoint and contextual weather panel.
- USGS earthquake endpoint with bbox, magnitude, and period filters.
- NASA EONET global events endpoint and "What's happening now?" rail.
- Location context endpoint combining reverse geocoding, weather, nearby earthquake count, and country data when configured.
- Provider-pattern structure for weather, earthquakes, events, search, countries, and future modules.
- Redis-backed cache with in-memory fallback when Redis is not available.
- Security basics: Helmet, CORS config, throttling, validation pipe, DTO validation, external-provider timeouts.

## Running Locally

There is also a detailed Portuguese project guide at [docs/GUIA_DO_PROJETO.md](docs/GUIA_DO_PROJETO.md).

```bash
npm install
npm run dev
```

Default local URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000/api`

If another process already uses port `3000`, run the backend on another port:

```bash
PORT=3100 npm run start -w @world-monitor/backend
VITE_API_BASE_URL=http://127.0.0.1:3100/api npm run dev -w @world-monitor/frontend
```

## Docker

```bash
cp .env.example .env
docker compose up --build
```

Services:

- `frontend`: Vite production preview on `5173`
- `backend`: Nest API on `3000`
- `postgres`: PostGIS database on `5432`
- `redis`: Redis on `6379`

## Deploy em uma VPS

O stack de produção publica o frontend e a API no mesmo domínio. O Caddy entrega os arquivos do React, encaminha `/api/*` para o NestJS e gerencia HTTPS automaticamente. PostgreSQL e Redis permanecem acessíveis apenas pela rede interna do Docker.

Pré-requisitos na VPS:

- Linux com Docker Engine e o plugin Docker Compose.
- Portas TCP `80` e `443` liberadas no firewall, além da porta de administração SSH.
- Registro DNS `A` do domínio apontando para o IPv4 público da VPS.

Primeiro deploy:

```bash
git clone URL_DO_SEU_REPOSITORIO terra-radar
cd terra-radar
chmod +x deploy-vps.sh
./deploy-vps.sh init terraradar.com.br seu-email@exemplo.com
nano .env.vps
./deploy-vps.sh doctor
./deploy-vps.sh deploy
```

Comandos de operação:

```bash
./deploy-vps.sh update
./deploy-vps.sh status
./deploy-vps.sh logs
./deploy-vps.sh logs backend
./deploy-vps.sh restart
./deploy-vps.sh stop
```

O arquivo `.env.vps` contém os segredos da instalação, recebe permissão `600` e não é versionado. O comando `stop` preserva os volumes e dados. O script não oferece uma remoção automática dos volumes para evitar exclusões acidentais.

## Environment

Required for local MVP basics:

```env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty
VITE_MAP_PROJECTION=mercator
NOMINATIM_USER_AGENT=WorldMonitor/0.1 contact@example.com
```

Optional keys:

```env
RESTCOUNTRIES_API_KEY=
OPENAQ_API_KEY=
NASA_FIRMS_API_KEY=
OPENSKY_CLIENT_ID=
OPENSKY_CLIENT_SECRET=
TOMTOM_API_KEY=
HERE_API_KEY=
AISSTREAM_API_KEY=
```

`RESTCOUNTRIES_API_KEY` is needed for real country detail data because the public REST Countries v3 endpoint is deprecated and v5 requires bearer authentication. The app does not use the REST Countries demo key as if it were real data.
`OPENAQ_API_KEY` enables real air-quality readings from OpenAQ v3. The backend also accepts `OPENAQ` as a legacy local alias.

## Real Data Sources

- Map tiles/style: OpenFreeMap with OpenStreetMap data.
- Search/reverse geocoding: Nominatim.
- Weather: Open-Meteo forecast API.
- Earthquakes: USGS FDSN event API.
- Global natural events: NASA EONET v3.
- Country details: REST Countries v5, when `RESTCOUNTRIES_API_KEY` is configured.

## API Examples

```bash
curl 'http://localhost:3000/api/weather?lat=-24.725&lon=-53.7417'
curl 'http://localhost:3000/api/earthquakes?south=-90&north=90&west=-180&east=180&magnitude=5&period=7d'
curl 'http://localhost:3000/api/events?south=-85&north=85&west=-180&east=180&days=14&limit=10'
curl 'http://localhost:3000/api/search?q=Tokyo'
curl 'http://localhost:3000/api/map/context?lat=-24.725&lon=-53.7417&includeWeather=true&includeCountry=true'
curl 'http://localhost:3000/api/air-quality?lat=-24.725&lon=-53.7417'
```

## Attribution

The map keeps attribution visible in the UI:

- OpenStreetMap contributors
- OpenFreeMap
- OpenMapTiles, where included by the style

Provider source and update time are shown in event/weather panels where available.

## Validation Commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Current Limitations

- Default projection is `mercator`. `VITE_MAP_PROJECTION=globe` is supported, but the current OpenFreeMap style produced visible tile artifacts in headless validation, so globe is not the default yet.
- Flights, NASA FIRMS fires, satellites, traffic, and maritime are structured as modules/interfaces but intentionally return provider status only until their phases are implemented.
- OpenAQ needs a nearby monitoring station within 25 km of the clicked point; otherwise air quality is shown as unavailable instead of estimated.
- REST Countries now requires a key; without it, country details are marked unavailable while place/search/weather still work.
- The production bundle is large because MapLibre is included in the initial chunk. Code splitting is a good Phase 2 optimization.

## Roadmap

Phase 2:

- OpenSky flights with bbox refresh.
- NASA FIRMS wildfires.
- Map-based OpenAQ visualization and legends beyond the contextual panel.
- CelesTrak/satellite.js.
- Timeline-aware events/weather layers.

Phase 3:

- TomTom/HERE traffic providers.
- AIS maritime provider.
- Satellite imagery and advanced weather layers.
- Alerts, saved locations, favorites, and user accounts.
