# Guia Do Projeto World Monitor

Este documento explica como rodar, configurar, testar e entender a primeira versão do **World Monitor**, uma plataforma web de monitoramento geográfico global com dados reais.

O princípio central do projeto é:

> **Real data or no data.**

Ou seja: a aplicação não inventa aviões, incêndios, terremotos, trânsito, clima ou eventos. Quando uma integração ainda não está configurada ou pertence a uma fase futura, a interface informa isso claramente.

## Visão Geral

O World Monitor é uma aplicação full stack com:

- Mapa interativo global.
- Busca de lugares.
- Camadas ativáveis.
- Painel contextual ao clicar no mapa.
- Eventos globais recentes.
- Dados reais de clima, terremotos e eventos naturais.
- Backend intermediando integrações externas.
- Estrutura preparada para voos, incêndios, satélites, qualidade do ar, tráfego e navios.

## Stack

Frontend:

- React
- TypeScript
- Vite
- MapLibre GL JS
- Tailwind CSS
- Lucide Icons
- Zustand
- TanStack Query

Backend:

- Node.js
- NestJS
- TypeScript

Banco/cache/infra:

- PostgreSQL
- PostGIS
- Redis
- Docker
- Docker Compose

## Estrutura De Pastas

```text
.
├── apps
│   ├── backend
│   │   └── src
│   │       ├── common
│   │       ├── modules
│   │       │   ├── air-quality
│   │       │   ├── country
│   │       │   ├── earthquake
│   │       │   ├── events
│   │       │   ├── fire
│   │       │   ├── flight
│   │       │   ├── map
│   │       │   ├── maritime
│   │       │   ├── satellite
│   │       │   ├── search
│   │       │   ├── traffic
│   │       │   └── weather
│   │       └── main.ts
│   └── frontend
│       └── src
│           ├── components
│           ├── features
│           ├── hooks
│           ├── services
│           ├── stores
│           ├── types
│           └── utils
├── docker
│   └── postgres
├── docs
├── docker-compose.yml
├── package.json
├── README.md
└── .env.example
```

## Pré-Requisitos

Instale:

- Node.js 22 ou superior.
- npm 11 ou superior.
- Docker Desktop, se for usar Docker.

Verifique:

```bash
node --version
npm --version
docker --version
```

## Instalação Local

Na raiz do projeto:

```bash
npm install
```

Depois rode frontend e backend juntos:

```bash
npm run dev
```

URLs padrão:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000/api`

## Quando A Porta 3000 Já Estiver Ocupada

Se já existir outro processo usando `3000`, rode o backend em outra porta:

```bash
PORT=3100 npm run start -w @world-monitor/backend
```

Em outro terminal, rode o frontend apontando para essa porta:

```bash
VITE_API_BASE_URL=http://127.0.0.1:3100/api npm run dev -w @world-monitor/frontend
```

Nesse modo:

- Frontend: `http://127.0.0.1:5173`
- Backend: `http://127.0.0.1:3100/api`

## Rodando Com Docker

Crie o arquivo `.env`:

```bash
cp .env.example .env
```

Suba os serviços:

```bash
docker compose up --build
```

Serviços criados:

- `frontend`: aplicação web na porta `5173`
- `backend`: API NestJS na porta `3000`
- `postgres`: banco PostgreSQL/PostGIS na porta `5432`
- `redis`: cache Redis na porta `6379`

Se o Docker falhar com erro como `no space left on device` ou `input/output error`, libere espaço no Docker Desktop. Durante a validação deste projeto, o build final ficou bloqueado por falta de espaço no storage do Docker Desktop, não por erro do código.

Comandos úteis:

```bash
docker compose config
docker compose build
docker compose up
docker compose down
docker system df
```

## Variáveis De Ambiente

Arquivo de referência:

```bash
.env.example
```

Principais variáveis:

```env
NODE_ENV=development

FRONTEND_PORT=5173
BACKEND_PORT=3000

VITE_API_BASE_URL=http://localhost:3000/api
VITE_MAP_STYLE_URL=https://tiles.openfreemap.org/styles/liberty
VITE_MAP_PROJECTION=mercator

DATABASE_URL=postgresql://world_monitor:world_monitor@postgres:5432/world_monitor
REDIS_URL=redis://redis:6379
CORS_ORIGIN=http://localhost:5173
NOMINATIM_USER_AGENT=WorldMonitor/0.1 contact@example.com

RESTCOUNTRIES_API_KEY=
OPENAQ_API_KEY=
NASA_FIRMS_API_KEY=
OPENSKY_CLIENT_ID=
OPENSKY_CLIENT_SECRET=
TOMTOM_API_KEY=
HERE_API_KEY=
AISSTREAM_API_KEY=
```

Observações:

- `VITE_MAP_PROJECTION=mercator` é o padrão atual.
- `VITE_MAP_PROJECTION=globe` existe, mas não é o padrão porque o style atual apresentou artefatos visuais em validação headless.
- `RESTCOUNTRIES_API_KEY` é necessária para detalhes reais de países.
- `OPENAQ_API_KEY` habilita qualidade do ar real via OpenAQ v3. O backend também aceita `OPENAQ` como alias local, caso você já tenha configurado assim.
- OpenSky usa OAuth: configure `OPENSKY_CLIENT_ID` e `OPENSKY_CLIENT_SECRET` quando a fase de voos for implementada.
- Chaves privadas nunca devem ser colocadas no frontend.

## Comandos Do Projeto

Rodar tudo em desenvolvimento:

```bash
npm run dev
```

Build completo:

```bash
npm run build
```

Typecheck:

```bash
npm run typecheck
```

Lint:

```bash
npm run lint
```

Testes:

```bash
npm test
```

Auditoria de dependências:

```bash
npm audit
npm audit --omit=dev
```

## O Que Foi Implementado Na Fase 1

Frontend:

- Tela principal com mapa ocupando praticamente toda a viewport.
- Interface dark com estética de central de monitoramento.
- Top bar com marca, busca e controles.
- Painel `Layers` recolhível.
- Painel inferior `What's happening now?`.
- Painel contextual ao clicar no mapa ou em um evento.
- Camadas MapLibre para eventos e terremotos.
- Clustering para dados geográficos.
- Estados de loading, erro, contagem e indisponibilidade por camada.
- Mobile preparado com painéis em comportamento tipo bottom sheet.

Backend:

- API NestJS modular.
- Validação de DTOs.
- Helmet.
- CORS configurável.
- Rate limiting.
- Cache Redis com fallback em memória.
- HTTP client com timeout.
- Tratamento global de erros.
- Providers separados por fonte externa.

Dados reais:

- Clima via Open-Meteo.
- Terremotos via USGS.
- Eventos naturais via NASA EONET.
- Busca e reverse geocoding via Nominatim.
- Países via REST Countries v5 quando configurado.

## APIs Externas

### Open-Meteo

Usada para:

- Temperatura.
- Sensação térmica.
- Umidade.
- Precipitação.
- Chuva.
- Vento.
- Pressão.
- Previsão curta.

Endpoint interno:

```http
GET /api/weather?lat=&lon=
```

### USGS Earthquake API

Usada para terremotos reais.

Endpoint interno:

```http
GET /api/earthquakes?south=&north=&west=&east=&magnitude=&period=
```

Filtros:

- `magnitude`: `all`, `2`, `4`, `5`, `6`
- `period`: `hour`, `24h`, `7d`, `30d`

### NASA EONET

Usada para eventos naturais globais.

Endpoints internos:

```http
GET /api/events?south=&north=&west=&east=&days=&limit=
GET /api/events/now
```

### Nominatim

Usada para:

- Busca de países, cidades, bairros e endereços.
- Reverse geocoding ao clicar no mapa.

Endpoint interno:

```http
GET /api/search?q=
```

Importante: configure `NOMINATIM_USER_AGENT` com um identificador adequado.

### REST Countries

Usada para dados de países, quando `RESTCOUNTRIES_API_KEY` está configurada.

Endpoint interno:

```http
GET /api/countries/:code
```

Sem chave, a API retorna indisponibilidade em vez de mostrar dados falsos.

## Endpoints Principais

Health check:

```bash
curl http://localhost:3000/api/health
```

Clima em Toledo:

```bash
curl 'http://localhost:3000/api/weather?lat=-24.725&lon=-53.7417'
```

Terremotos globais M5+ nos últimos 7 dias:

```bash
curl 'http://localhost:3000/api/earthquakes?south=-90&north=90&west=-180&east=180&magnitude=5&period=7d'
```

Eventos EONET:

```bash
curl 'http://localhost:3000/api/events?south=-85&north=85&west=-180&east=180&days=14&limit=10'
```

Eventos relevantes agora:

```bash
curl 'http://localhost:3000/api/events/now'
```

Busca por Tokyo:

```bash
curl 'http://localhost:3000/api/search?q=Tokyo'
```

Contexto de localização:

```bash
curl 'http://localhost:3000/api/map/context?lat=-24.725&lon=-53.7417&includeWeather=true&includeCountry=true'
```

## Camadas Da Interface

Weather:

- Weather: implementado via painel contextual.
- Temperature: preparado para Fase 2.
- Rain: preparado para Fase 2.
- Wind: preparado para Fase 2.
- Air Quality: preparado para Fase 2.

Transport:

- Traffic: preparado para Fase 3.
- Flights: preparado para Fase 2.
- Ships: preparado para Fase 3.

Natural Events:

- Earthquakes: implementado.
- Wildfires: preparado para Fase 2.
- Volcanoes: preparado para Fase 2.
- Floods: preparado para Fase 2.

Space:

- Satellites: preparado para Fase 2.
- ISS: preparado para Fase 2.

Information:

- Global Events: implementado via NASA EONET.
- Country Information: implementado quando REST Countries está configurado.

## Banco De Dados

O Docker inicializa PostgreSQL com PostGIS usando:

```text
docker/postgres/init.sql
```

Tabelas preparadas:

- `saved_locations`
- `event_bookmarks`
- `alert_rules`

Essas tabelas deixam o projeto pronto para favoritos, alertas, locais salvos e histórico controlado. O MVP não persiste dados externos indiscriminadamente.

## Cache

O backend usa Redis quando `REDIS_URL` está disponível.

Se Redis não estiver disponível, usa cache em memória como fallback.

Exemplos de TTL:

- Weather: cerca de 10 minutos.
- Earthquakes: cerca de 2 minutos.
- Events: cerca de 5 minutos.
- Search/reverse geocode: cerca de 24 horas.
- Country: cerca de 24 horas.

## Segurança

Implementado:

- Helmet.
- CORS configurável.
- Rate limiting.
- DTO validation.
- Timeout para provedores externos.
- Erros isolados por integração.
- API keys somente no backend.
- `.env.example` sem credenciais reais.

## Validação Realizada

Comandos que passaram:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm audit
npm audit --omit=dev
```

Também foram feitos smoke tests reais para:

- Open-Meteo.
- USGS.
- NASA EONET.
- Nominatim.
- Map context.

O frontend foi validado com screenshot headless via Chrome DevTools com o mapa renderizado e console sem erros da aplicação.

## Troubleshooting

### Porta 3000 ocupada

Use outra porta no backend:

```bash
PORT=3100 npm run start -w @world-monitor/backend
```

E aponte o frontend para ela:

```bash
VITE_API_BASE_URL=http://127.0.0.1:3100/api npm run dev -w @world-monitor/frontend
```

### Mapa não aparece

Verifique:

- Se há internet.
- Se `VITE_MAP_STYLE_URL` aponta para um style MapLibre válido.
- Se o navegador suporta WebGL.
- Se o console mostra erro de worker MapLibre.

### Dados de países indisponíveis

Configure:

```env
RESTCOUNTRIES_API_KEY=
```

Sem essa chave, o projeto mantém o painel funcionando, mas não inventa dados de país.

### Qualidade do ar indisponível

Configure:

```env
OPENAQ_API_KEY=
```

Teste direto:

```bash
curl 'http://localhost:3000/api/air-quality?lat=-24.725&lon=-53.7417'
```

A OpenAQ só retorna medições onde há estação dentro do raio consultado. Se não houver estação em até 25 km, o painel mostra indisponível.

### Docker falha por falta de espaço

Sintomas comuns:

```text
no space left on device
input/output error
metadata_v2.db
meta.db
```

Verifique:

```bash
df -h
docker system df
```

Depois libere espaço pelo Docker Desktop ou remova recursos antigos de forma controlada.

### API externa fora do ar

Cada provider falha de forma isolada. O mapa e as outras camadas continuam funcionando.

## Fases Futuras

Fase 2:

- OpenSky para voos.
- NASA FIRMS para incêndios.
- Visualização de qualidade do ar no mapa com legenda.
- CelesTrak com satellite.js.
- Timeline mais integrada.
- Visualizações avançadas de clima.

Fase 3:

- TomTom/HERE Traffic.
- AISStream para navios.
- Satellite imagery.
- Alertas.
- Histórico.
- Favoritos.
- Contas de usuário.

## Como Saber Se Está Tudo Funcionando

Abra:

```text
http://localhost:5173
```

Você deve conseguir:

- Ver o mapa mundial.
- Arrastar e dar zoom.
- Buscar por `Tokyo`.
- Clicar em lugares no mapa.
- Ver clima real no painel contextual.
- Ativar `Earthquakes`.
- Ver terremotos reais.
- Ver eventos reais em `What's happening now?`.

Se uma camada futura for ativada, ela deve informar indisponibilidade ou fase futura em vez de mostrar dados falsos.
