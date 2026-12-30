# Terra Radar

Clima e previsão para usar no celular, com um mapa do que está acontecendo no mundo agora. No ar em [terraradar.com.br](https://terraradar.com.br).

- **Clima**: a previsão das próximas 24 horas é uma paisagem viva. O relevo é a temperatura, o céu muda com a hora e com o tempo, e dá para arrastar para ver mais tarde. Abaixo, os próximos 7 dias, a melhor hora para correr, estender roupa ou ir à praia, e os detalhes de hoje.
- **Mundo**: globo com terremotos, ciclones, vulcões e incêndios, dia e noite em tempo real, placas tectônicas e zoom até a rua.
- **Notícias**: uma notícia por tela, de jornais do mundo inteiro e em português, com filtros, busca, o que cada jornal contou e o link para a matéria.

O app pode ser instalado na tela inicial, abre com os últimos dados mesmo sem internet e não tem cadastro nem rastreadores.

## Rodar no computador

Precisa do Node.js 22 ou mais novo.

```bash
npm install
npm run dev
```

Site em `http://localhost:5173` e API em `http://localhost:3000/api`. Não é preciso nenhuma chave.

Se a porta 3000 estiver ocupada:

```bash
PORT=3100 npm run dev -w @world-monitor/backend
API_PROXY=http://localhost:3100 npm run dev -w @world-monitor/frontend
```

Ou tudo com Docker: `docker compose up --build`.

## Conferir antes de publicar

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

## Publicar na VPS

O Nginx da VPS recebe as visitas, cuida do HTTPS e repassa para `http://127.0.0.1:8083`, onde fica o Terra Radar (a porta muda em `TERRA_RADAR_PORT`, no `.env.vps`).

Primeira vez, em um Linux com Docker e o domínio apontando para o servidor:

```bash
./deploy-vps.sh init terraradar.com.br seu-email@exemplo.com
./deploy-vps.sh deploy
```

Depois, para cada atualização enviada ao repositório:

```bash
./deploy-vps.sh update
```

Outros comandos: `status`, `logs`, `restart`, `stop` e `doctor`. Rode `./deploy-vps.sh help` para ver todos.

## De onde vêm os dados

| Dado | Fonte |
| --- | --- |
| Previsão e busca de cidades | [Open-Meteo](https://open-meteo.com/) (CC BY 4.0) e GeoNames |
| Lista de cidades do Brasil | IBGE |
| Avisos de tempo severo no Brasil | [INMET](https://avisos.inmet.gov.br/) |
| Enchentes, secas e contornos dos desastres | [GDACS](https://www.gdacs.org/) (ONU e Comissão Europeia) |
| Tsunamis, aurora e tempestade solar | [NOAA](https://www.noaa.gov/) |
| Rota da Estação Espacial | [NASA](https://www.nasa.gov/) |
| Qualidade do ar | Copernicus (CAMS), pelo Open-Meteo |
| Fotos de satélite | [NASA GIBS](https://www.earthdata.nasa.gov/gibs): GOES-19 e NOAA-21 |
| Câmeras ao vivo | Canais do YouTube que deixam mostrar o vídeo em outros sites, listados em `apps/frontend/src/lib/cameras.json` (`npm run cameras` confere quais estão no ar) |
| Vento no globo (previsão) | NOAA GFS, pelo [PacIOOS](https://www.pacioos.hawaii.edu/) |
| Temperatura do mar | [NASA GIBS](https://www.earthdata.nasa.gov/gibs): GHRSST MUR |
| Água e ondas nas praias | [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) (CC BY 4.0) |
| Fotos da Terra no globo | NASA: Blue Marble e luzes das cidades (Suomi NPP) |
| Filme dos últimos 30 dias | USGS e NASA EONET |
| Raios | [NOAA](https://registry.opendata.aws/noaa-goes/): satélite GOES-19 |
| TV do mundo | Sinal aberto das próprias emissoras (o endereço sai do domínio delas ou é o que o site oficial toca), em `apps/frontend/src/lib/tv.json`; `npm run tv` confere quais estão no ar |
| Rádios do mundo | [Radio Browser](https://www.radio-browser.info/) (domínio público) |
| Câmeras do mundo inteiro | [Windy Webcams](https://api.windy.com/webcams): a chave grátis já vem no código; `WINDY_API_KEY` troca por outra |
| Fotos e medições das boias no oceano | [NOAA NDBC](https://www.ndbc.noaa.gov/) |
| Asteroides e meteoros | [NASA JPL](https://ssd-api.jpl.nasa.gov/) |
| Lançamentos de foguetes e astronautas | [Launch Library](https://thespacedevs.com/llapi), do The Space Devs (grátis até 15 pedidos por hora) |
| Órbita da estação chinesa e do Hubble | [CelesTrak](https://celestrak.org/) |
| Foto da Terra inteira | [NASA EPIC](https://epic.gsfc.nasa.gov/), na nave DSCOVR |
| Antenas que falam com as naves | [NASA Deep Space Network](https://eyes.nasa.gov/dsn/dsn.html) |
| O mais lido em cada país | [Wikipédia e Wikimedia](https://doc.wikimedia.org/generated-data-platform/aqs/analytics-api/) |
| Sismógrafos ao vivo | [GEOFON](https://geofon.gfz.de/) (precisa de saída TCP na porta 18000) e [EarthScope](https://www.earthscope.org/) |
| O que as rádios estão tocando | O próprio sinal de cada rádio |
| Norte verdadeiro na bússola | Modelo magnético mundial da NOAA, pelo pacote `geomagnetism` |
| Radar de chuva | [RainViewer](https://www.rainviewer.com/): gratuito para sites pequenos e sem fins comerciais, com crédito |
| Nome da cidade pela localização | Nominatim / OpenStreetMap |
| Terremotos | USGS |
| Ciclones, vulcões e incêndios | NASA EONET |
| Mapa | OpenFreeMap, OpenMapTiles e OpenStreetMap |
| Notícias | RSS de quase 50 jornais, listados em `apps/backend/src/modules/news/sources.ts`: título, resumo, foto com crédito e link. Só a Agência Brasil, que permite republicar, aparece inteira |
| Tradução das notícias | [Bergamot](https://github.com/browsermt/bergamot-translator) com os modelos do Firefox (MPL 2.0), no próprio servidor |
| Placas tectônicas | Peter Bird (2003), Hugo Ahlenius e Nordpil (ODC-By) |

O uso gratuito do Open-Meteo é só para projetos **não comerciais**. Se o site passar a ter anúncios ou assinatura, é preciso contratar um plano deles.

A tradução é gratuita e não usa nenhum serviço externo. Na primeira vez, o servidor baixa cerca de 450 MB de modelos para a pasta de dados e usa até 1,2 GB de memória enquanto traduz. Mantenha essa pasta entre as atualizações.

Como o código está organizado: [docs/GUIA_DO_PROJETO.md](docs/GUIA_DO_PROJETO.md).
