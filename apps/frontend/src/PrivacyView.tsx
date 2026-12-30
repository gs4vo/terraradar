import { navigate, pathOf } from "./lib/router";

export default function PrivacyView() {
  return (
    <main className="privacy wrap">
      <a
        href={pathOf("clima")}
        onClick={(event) => {
          event.preventDefault();
          navigate("clima");
        }}
      >
        Voltar para o clima
      </a>
      <h1>Privacidade</h1>
      <p>O Terra Radar não tem cadastro, anúncios nem ferramentas que acompanham o que você faz.</p>
      <h2>Sua localização</h2>
      <p>
        Só é usada se você tocar em “Usar minha localização” e permitir. Antes de sair do seu aparelho, ela é arredondada
        para cerca de 1 km. O servidor usa esse ponto para descobrir o nome da cidade e buscar a previsão, e guarda só o
        resultado, sem ligação com você.
      </p>
      <h2>O que fica no seu aparelho</h2>
      <p>
        A cidade escolhida, as favoritas, seu personagem, as notícias salvas e já vistas e as últimas previsões e eventos, para o app abrir na hora. Para
        apagar, limpe os dados do site no navegador. O movimento do aparelho, usado em “Aponte para o céu”, não sai dele.
      </p>
      <h2>Aparecer no globo e contar se chove</h2>
      <p>
        Você só aparece para outras pessoas se tocar em “Aparecer no globo”. Elas veem um ponto na região da cidade
        escolhida no Clima, com precisão de uns 50 km, sem nome. O ponto some pouco depois de você fechar o app. Quem
        está no globo pode mandar um aceno, e nada mais. Se você responder “Está chovendo aí?”, a resposta aparece no
        mapa por 1 hora, com precisão de uns 10 km. Para isso, seu aparelho cria um código aleatório, que não diz quem
        você é e não é mostrado a ninguém. Tudo fica só na memória do servidor e se apaga sozinho.
      </p>
      <h2>Notificações</h2>
      <p>
        Só existem se você ligar. Nesse caso, o servidor guarda a cidade escolhida, o que você quer receber (até os foguetes que pediu para ver subir) e o endereço
        que o seu navegador cria para o aparelho, sem nome nem conta. As mensagens passam, criptografadas, pelo serviço
        de notificações do navegador (Google, Apple, Mozilla ou Microsoft). Ao desligar, tudo isso é apagado.
      </p>
      <h2>Quem mais participa</h2>
      <p>
        A previsão vem do Open-Meteo e os nomes de lugares, do OpenStreetMap: eles recebem o ponto aproximado pelo nosso
        servidor, sem saber quem pediu. Na tela Mundo, seu navegador baixa o mapa direto do OpenFreeMap, que vê seu
        endereço de internet, como qualquer site que você visita. O mesmo vale para o RainViewer, se você ligar o radar de
        chuva, para a NASA, ao ver as nuvens ou o mar ou ao aproximar o globo, para o YouTube e a Windy, ao abrir as câmeras, e para a NOAA, se abrir a foto de uma boia. Em Espaço, a foto da Terra inteira vem da NASA e as dos astronautas, do The Space Devs. Ao ouvir uma rádio ou ver um canal de TV, o som e a imagem vêm direto do endereço deles. Nenhum deles é
        carregado antes disso.
      </p>
      <p>
        Em Notícias, os textos vêm do nosso servidor, que também faz a tradução. As fotos vêm direto do site de cada
        jornal, que vê seu endereço de internet, mas não recebe de nós o que você leu, salvou ou buscou.
      </p>
      <p>
        Como todo servidor, o nosso pode manter por um tempo registros técnicos de acesso, usados apenas para segurança e
        manutenção.
      </p>
    </main>
  );
}
