# Guia do projeto

Como o Terra Radar funciona por dentro e onde mexer. Para rodar e publicar, veja o [README](../README.md).

## Visão geral

```text
celular ── Nginx ── Caddy ─┬─ site (React)
                           └─ /api ── backend (NestJS) ── Redis
                                         ├─ Open-Meteo, Nominatim, INMET
                                         └─ USGS, NASA, GDACS, NOAA
```

Não há banco de dados nem contas. O Redis só guarda respostas por um tempo; sem ele, o backend usa a própria memória.

A exceção são as notificações: quem liga fica no arquivo `notifications.json`, no volume `app_data` do Docker (variável `DATA_DIR`). Ele também tem as chaves de envio, criadas sozinhas na primeira vez. Não apague esse volume: os aparelhos só voltariam a receber depois de abrir o app de novo.

## Backend (`apps/backend/src`)

| Rota | O que devolve |
| --- | --- |
| `GET /api/forecast?lat&lon` | Agora e 8 dias, com todas as horas, no horário do lugar |
| `GET /api/cities/search?q` | Até 8 cidades, com o Brasil e as maiores primeiro |
| `GET /api/cities/reverse?lat&lon` | A cidade de um ponto |
| `GET /api/alerts?lat&lon` | Avisos do INMET que valem para um ponto do Brasil |
| `GET /api/world` | Todos os eventos do mundo e a situação de cada fonte |
| `GET /api/world/shapes` | Contornos dos desastres de agora, para o "E se fosse aqui?" |
| `GET /api/world/sky` | Aurora, tempestade solar e a rota da Estação Espacial nas próximas 4 horas |
| `GET /api/world/beaches` | Temperatura da água e altura das ondas em praias conhecidas |
| `GET /api/world/wind` | Previsão do vento no mundo inteiro para a hora atual |
| `GET /api/world/history` | Terremotos fortes, ciclones e vulcões dos últimos 30 dias |
| `GET /api/world/satellite` | Horários das fotos de satélite das últimas 5 horas |
| `GET /api/cameras/top?group` | Câmeras mais vistas da Windy em um filtro: `all`, `sun` (sol perto do horizonte), `BR`, `beach`, `city` ou `nature` |
| `GET /api/cameras/near?lat&lon` | Câmeras da Windy até 100 km de um ponto |
| `GET /api/lightning?since` | Raios dos últimos 15 minutos nas Américas; só baixa do satélite enquanto alguém está olhando |
| `GET /api/radios` | Rádios do mundo com lugar e endereço do som, poucas por região; o catálogo é refeito uma vez por dia |
| `GET /api/radios/playing` | Músicas que as rádios mais ouvidas estão tocando; só pergunta às rádios enquanto alguém está olhando |
| `GET /api/planet/buoys` | Boias da NOAA com foto recente, e o mar em volta |
| `GET /api/planet/space` | Asteroides que passam perto nos próximos dias e meteoros que explodiram no ar |
| `GET /api/space/launches` | Próximos lançamentos de foguetes, em português |
| `GET /api/space/crews` | Quem está nas estações espaciais agora |
| `GET /api/space/orbits` | Caminho da estação chinesa e do Hubble nas próximas 4 horas |
| `GET /api/space/earth` | Fotos da Terra inteira do último dia disponível |
| `GET /api/space/antennas` | Com quais naves as antenas da NASA falam agora |
| `GET /api/planet/curiosity?country` | O que um país mais leu na Wikipédia |
| `GET /api/ground`, `GET /api/ground/trace?station&since` | Sismógrafos ao vivo e o traço de um deles; só liga enquanto alguém está olhando |
| `GET` e `PUT /api/people`, `POST /api/people/off`, `POST /api/people/wave` | Quem escolheu aparecer no globo, e os acenos |
| `GET` e `PUT /api/people/rain`, `GET /api/people/rain/near?lat&lon` | Respostas de "Está chovendo aí?" da última hora |
| `GET /api/cameras?tiles` | Câmeras do catálogo da Windy em blocos do mapa |
| `GET /api/world/passes?lat&lon` | Próximas passagens visíveis da Estação Espacial em um lugar |
| `GET /api/notifications/key`, `PUT /api/notifications`, `POST /api/notifications/off` | Ligar e desligar as notificações de um aparelho |
| `GET /api/news` | Até 150 notícias já em português, com o que cada jornal contou |
| `GET /api/health` | Se o servidor está de pé |

- **Resposta rápida**: `common/cache/cache.service.ts` devolve o que tem guardado e atualiza por trás. Pedidos iguais ao mesmo tempo viram uma consulta só.
- **Mundo**: `modules/world/world.service.ts` busca os eventos de 2 em 2 minutos (tsunamis) até de hora em hora (enchentes e secas), com ou sem visitantes. Se uma fonte cai, os últimos dados bons dela continuam no ar.
- **Queimadas controladas** ficam de fora dos incêndios (`eonet.provider.ts`).
- **Textos em português** dos lugares: `modules/world/translate.ts`.
- **Notícias**: `modules/news/news.service.ts` lê os jornais de `sources.ts` a cada 10 minutos, junta o mesmo fato (`stories.ts`), decide lugar e assunto (`classify.ts`) e guarda tudo em `news.json`, na pasta de dados.
- **Tradução das notícias**: `modules/news/translator.ts` roda os modelos do Firefox em uma thread separada, um idioma por vez, sempre passando pelo inglês. Erros que se repetem são corrigidos em `wording.ts`.
- **Limite de acessos**: 120 por minuto por visitante. Depende de o Nginx repassar o IP com `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`. Sem isso o limite não é aplicado, para não bloquear todo mundo junto.
- **Localização**: o ponto chega arredondado para cerca de 1 km e não é ligado a ninguém.

## Site (`apps/frontend/src`)

| Pasta | Conteúdo |
| --- | --- |
| `lib/` | Regras sem tela: previsão, notas das atividades, eventos, armazenamento |
| `scene/` | A paisagem viva |
| `weather/` | Tela Clima e escolha da cidade |
| `world/` | Tela Mundo. Só é baixada por quem abre |
| `news/` | Tela Notícias |
| `styles/` | CSS |

A cena:

- `sky.ts` calcula cores, sol, lua, nuvens e chuva para uma hora qualquer.
- `landscapes.ts` tem os desenhos das cidades.
- `street.ts` anima carros, ônibus, pessoas e aviões. `ambient.ts` anima o fundo.
- `occasions.ts` decide as datas especiais (Natal, virada do ano, festas juninas) e `festive.ts` desenha.
- `SkyScene.ts` junta tudo e cuida do arrastar. Ela para sozinha quando sai da tela e respeita quem pede menos animação no aparelho.

### Mudanças comuns

- **Desenhar outra cidade**: em `landscapes.ts`, acrescente o nome em `LandscapeId`, as coordenadas em `LANDMARKS` e o desenho em `DRAWINGS` (400 de largura, chão em `y = 0`). As demais cidades recebem uma paisagem pelo litoral, altitude e população.
- **Nova "boa hora para"**: acrescente em `ACTIVITIES` (`lib/activities.ts`) uma nota de 0 a 1 por hora, e o ícone em `weather/Activities.tsx`.
- **Nova data especial**: a regra vai em `occasionAt` (`scene/occasions.ts`) e o desenho em `drawFestive` (`scene/festive.ts`).
- **Ícones**: em `apps/frontend/public`. `icon-*.png` é a arte do app, `icon.svg` é a versão simples da aba do navegador e `badge.png` é o ícone branco das notificações. Ao trocar algum, aumente o `?v=` em `index.html`, `manifest.webmanifest` e `sw.js`.
- **Imagem que aparece ao compartilhar o link**: `apps/frontend/public/preview.jpg` (1200 x 630).
- **Novo tipo de evento no mapa**: acrescente a fonte em `modules/world` (backend) e o nome, a cor e o ícone em `KINDS` (`lib/worldEvents.ts`). O filtro aparece sozinho no painel quando houver algum.
- **Novo jornal**: uma linha em `modules/news/sources.ts` (backend). Só use `republish` com quem permite republicar a matéria inteira.
- **Quando notificar**: horários e gravidade mínima estão no começo de `modules/notifications/notifications.service.ts`; os textos, em `messages.ts`.
- **Cartões de "A Terra hoje"**: textos e ordem em `lib/today.ts`; a tela, em `world/Stories.tsx`.
- **Imagem de compartilhar o tempo**: `scene/postcard.ts`.
- **Tocar em qualquer lugar**: a ficha do lugar fica em `world/PlacePanel.tsx`; o que há por perto, em `lib/nearby.ts`.
- **Vento**: busca em `modules/world/wind.ts` (backend); cores em `lib/wind.ts`; desenho em `world/Overlay.ts`, que diminui os riscos em aparelhos lentos e também cuida dos pulsos e dos ciclones girando.
- **O globo**: `world/Earth.ts` desenha as fotos da Terra (`assets/earth/`), o dia, a noite e as estrelas dentro do MapLibre. De perto ele dá lugar às fotos da NASA em blocos e, depois, ao mapa de ruas.
- **Painéis de Tempo**: um arquivo para cada em `world/sky/`; o de raios é `world/LightningPanel.tsx`. A cor e a luz de cada um estão em `COLORS` e `TONES`, em `world/WorldView.tsx`.
- **Destaques e amontoados do globo**: regras em `lib/grouping.ts`.
- **Praias**: a lista fica em `modules/world/sea.ts` (backend); as cores do mar, em `lib/sea.ts`.
- **Filme de 30 dias**: o que aparece em cada momento está em `lib/history.ts`; a barra, em `world/HistoryBar.tsx`.
- **Espaço**: `world/live/Space.tsx` junta as abas, uma por arquivo na mesma pasta; as regras ficam em `lib/space.ts` e as fontes em `modules/space` (backend). As câmeras em órbita têm `"orbit": true` em `lib/cameras.json`, e as do céu, `"night": true`. Nomes de bases, tipos de missão e naves em português: `launches.ts` e `antennas.ts`.
- **Lembrete de foguete**: guardado junto com a inscrição de notificações; quando avisar está em `launchMessage`, em `modules/notifications/messages.ts`. O aviso abre `/mundo?foguete=<id>`.
- **Oceano, tremores, pessoas e virada do ano**: uma tela para cada em `world/live/`; os textos em `lib/planet.ts`. A virada aparece sozinha de 28 de dezembro a 1º de janeiro, com as cidades de `lib/newYear.ts`.
- **Pessoas, acenos e respostas de chuva**: ficam só na memória do servidor (`modules/people`). Reiniciar apaga tudo, e com mais de um servidor cada um veria só os seus.
- **Desenho ao fundo do Clima**: sorteado em `weather/useScenery.ts` entre os de `scene/scenery.ts`. Para um novo, acrescente o desenho em `scene/landscapes.ts` e o nome em `scene/scenery.ts`.
- **Personagem**: desenho e opções em `scene/me.ts`; a tela em `weather/MeDialog.tsx`.
- **Aponte para o céu**: contas em `lib/astro.ts`, sensor do aparelho em `lib/sensor.ts`, estrelas em `lib/stars.ts` e desenho em `weather/SkyFinder.tsx`.
- **Modo quadro**: `weather/FrameFace.tsx`.
- **Cores do mapa**: `world/mapStyle.ts`.

## Funcionamento sem internet

O arquivo `public/sw.js` guarda o app; a última previsão de até 8 cidades e os últimos eventos ficam no armazenamento do navegador. Horas que já passaram são descartadas ao abrir, e uma previsão velha demais não é mostrada.

## Configuração da VPS (`.env.vps`)

| Variável | Para quê |
| --- | --- |
| `TERRA_RADAR_DOMAIN` | Domínio do site |
| `TERRA_RADAR_PORT` | Porta interna que o Nginx usa no `proxy_pass` (padrão 8083) |
| `NOMINATIM_USER_AGENT` | Identificação exigida pelo OpenStreetMap, com um e-mail de contato |

Variáveis antigas que ainda estejam no arquivo são ignoradas.
