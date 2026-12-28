import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { fetchNews } from "../lib/api";
import { Filter, FILTERS, NewsSnapshot, searchStories, Story, unseenFirst } from "../lib/news";
import { readStored, writeStored } from "../lib/storage";
import { ReportsDialog } from "./ReportsDialog";
import { StoryCard } from "./StoryCard";

const MAX_SEEN = 800;
const MAX_SAVED = 100;
/** Quantas novidades valem interromper a leitura com um aviso. */
const WORTH_TELLING = 5;

const isTyping = (target: EventTarget | null) => target instanceof HTMLInputElement;

export default function NewsView({ hidden }: { hidden: boolean }) {
  const feedRef = useRef<HTMLDivElement>(null);
  const { data, isError, refetch } = useQuery({
    queryKey: ["news"],
    queryFn: async ({ signal }) => {
      const snapshot = await fetchNews(signal);
      writeStored("news", snapshot);
      return snapshot;
    },
    initialData: () => readStored<NewsSnapshot>("news"),
    initialDataUpdatedAt: 0,
    refetchInterval: hidden ? false : 5 * 60_000,
    enabled: !hidden
  });

  const [seen] = useState(() => new Set(readStored<string[]>("news-seen")));
  /** A lista não muda enquanto a pessoa lê: só quando ela pede as novas. */
  const [list, setList] = useState<{ stories: Story[]; updatedAt: number }>();
  const [filter, setFilter] = useState<Filter>("tudo");
  const [query, setQuery] = useState<string>();
  const [saved, setSaved] = useState<Story[]>(() => readStored<Story[]>("news-saved") ?? []);
  const [open, setOpen] = useState<Story>();
  const [toast, setToast] = useState<{ text: string }>();

  const refresh = useCallback(
    (snapshot: NewsSnapshot) => {
      setList({ stories: unseenFirst(snapshot.stories, seen), updatedAt: snapshot.updatedAt });
    },
    [seen]
  );

  const started = useRef(false);
  useEffect(() => {
    // O que estava guardado aparece na hora; a primeira resposta do servidor toma o lugar se nada foi rolado.
    if (!data || (list && (list.updatedAt === data.updatedAt || started.current || feedRef.current!.scrollTop > 0))) return;
    started.current = Date.now() - data.updatedAt < 30 * 60_000;
    refresh(data);
  }, [data, list, refresh]);

  const known = useMemo(() => new Set(list?.stories.map(({ id }) => id)), [list]);
  const news = list && data ? data.stories.filter(({ id }) => !known.has(id)).length : 0;

  const shown = useMemo(() => {
    const all = list?.stories ?? [];
    if (query?.trim()) return searchStories(all, query);
    if (filter === "tudo") return all;
    return filter === "salvas" ? saved : all.filter(({ topics }) => topics.includes(filter));
  }, [list, filter, query, saved]);

  // Só depois de a lista nova estar na tela: antes disso, o navegador seguiria preso ao cartão que já mostrava.
  const search = query?.trim() ?? "";
  useLayoutEffect(() => {
    feedRef.current!.scrollTo({ top: 0, behavior: "instant" });
  }, [list, filter, search]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 1800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Marca a notícia que está na tela: ela se move um pouco e conta como vista.
  const count = shown.length;
  useEffect(() => {
    const feed = feedRef.current!;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          target.classList.toggle("on", isIntersecting);
          const id = (target as HTMLElement).dataset.id;
          if (!isIntersecting || !id || seen.has(id)) continue;
          seen.add(id);
          writeStored("news-seen", [...seen].slice(-MAX_SEEN));
        }
      },
      { root: feed, threshold: 0.6 }
    );
    feed.querySelectorAll(".story").forEach((card) => observer.observe(card));
    return () => observer.disconnect();
  }, [count, filter, query, list, seen]);

  const step = useCallback((by: number) => {
    const feed = feedRef.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    feed.scrollTo({ top: (Math.round(feed.scrollTop / feed.clientHeight) + by) * feed.clientHeight, behavior: calm ? "instant" : "smooth" });
  }, []);

  useEffect(() => {
    if (hidden || open) return;
    const onKey = (event: KeyboardEvent) => {
      const by = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key];
      if (!by || isTyping(event.target) || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      step(by);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [hidden, open, step]);

  const toggleSaved = (story: Story, only?: "save") => {
    const has = saved.some(({ id }) => id === story.id);
    if (has && only) return setToast({ text: "Já está nas salvas" });
    const next = has ? saved.filter(({ id }) => id !== story.id) : [story, ...saved].slice(0, MAX_SAVED);
    setSaved(next);
    writeStored("news-saved", next);
    setToast({ text: has ? "Saiu das salvas" : "Notícia salva" });
  };

  const send = async (story: Story) => {
    const { url } = story.reports[0]!;
    // Fechar a janela de compartilhar também chega como erro: não há o que mostrar.
    if (navigator.share) return void navigator.share({ title: story.title, text: story.title, url }).catch(() => undefined);
    const copied = await navigator.clipboard.writeText(url).then(() => true, () => false);
    setToast({ text: copied ? "Link copiado" : "Não deu para copiar o link" });
  };

  const [endTitle, endText] = !list
    ? isError
      ? ["As notícias não chegaram", "Confira a internet e tente de novo."]
      : ["Buscando as notícias", "Um instante."]
    : query?.trim() && count === 0
      ? ["Nada encontrado", "Tente outro país, cidade ou assunto."]
      : count === 0
        ? filter === "salvas"
          ? ["Nenhuma notícia salva", "Toque em Salvar, ou duas vezes na foto, para guardar uma notícia aqui."]
          : ["Nada deste assunto agora", "Volte mais tarde ou veja os outros."]
        : ["Você viu tudo", "Chegam notícias novas a cada 10 minutos."];

  return (
    <main className="news" hidden={hidden}>
      <h1 className="news-title">Notícias do mundo</h1>
      <div className="news-column">
        <div className="news-bar">
          {query === undefined ? (
            <>
              <button type="button" className="news-icon" aria-label="Buscar" onClick={() => setQuery("")}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m16.5 16.5 4.5 4.5" />
                </svg>
              </button>
              <div className="news-filters" role="group" aria-label="Assunto">
                {FILTERS.map(([id, name]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={filter === id}
                    onClick={(event) => {
                      event.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
                      setFilter(id);
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="news-search">
              <input
                type="search"
                autoFocus
                autoComplete="off"
                placeholder="País, cidade ou assunto"
                aria-label="Buscar notícias"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="button" className="news-icon" aria-label="Fechar busca" onClick={() => setQuery(undefined)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          )}
        </div>
        {news >= WORTH_TELLING && query === undefined && filter !== "salvas" && (
          <button type="button" className="news-fresh" onClick={() => refresh(data!)}>
            {news} notícias novas
          </button>
        )}
        <div className="news-feed" ref={feedRef} tabIndex={0} aria-label="Notícias, uma por tela">
          {shown.map((story, index) => (
            <StoryCard
              key={story.id}
              story={story}
              eager={index < 2}
              saved={saved.some(({ id }) => id === story.id)}
              onSave={(only) => toggleSaved(story, only)}
              onOpen={() => setOpen(story)}
              onSend={() => void send(story)}
            />
          ))}
          <section key={list ? "end" : "waiting"} className="story story-end">
            <h2>{endTitle}</h2>
            <p>{endText}</p>
            {isError && !list ? (
              <button type="button" className="pill" onClick={() => void refetch()}>
                Tentar de novo
              </button>
            ) : (
              list && (
                <button
                  type="button"
                  className="pill"
                  onClick={() => {
                    setQuery(undefined);
                    setFilter("tudo");
                    refresh(data ?? { stories: list.stories, updatedAt: list.updatedAt });
                  }}
                >
                  {count === 0 ? "Ver todas as notícias" : "Voltar ao começo"}
                </button>
              )
            )}
          </section>
        </div>
        <p className="news-toast" role="status" hidden={!toast}>
          {toast?.text}
        </p>
      </div>
      <div className="news-steps">
        <button type="button" aria-label="Notícia anterior" onClick={() => step(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 15 6-6 6 6" />
          </svg>
        </button>
        <button type="button" aria-label="Próxima notícia" onClick={() => step(1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
      {open && <ReportsDialog story={open} onClose={() => setOpen(undefined)} />}
    </main>
  );
}
