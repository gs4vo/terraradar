import { useEffect, useRef, useState } from "react";
import { ago, LANGUAGES, Story, StoryReport } from "../lib/news";

function Report({ report, now }: { report: StoryReport; now: number }) {
  const [whole, setWhole] = useState(false);
  return (
    <li>
      <p className="report-source">
        {report.source}, {report.country}
        <small>{ago(report.at, now)}</small>
      </p>
      <h3>{report.title}</h3>
      {whole ? report.text!.map((paragraph, index) => <p key={index}>{paragraph}</p>) : report.summary && <p>{report.summary}</p>}
      {report.original && (
        <p className="report-original">
          Tradução automática do {LANGUAGES[report.lang] ?? "original"}:{" "}
          <span lang={report.lang} dir="auto">
            {report.original}
          </span>
        </p>
      )}
      <div className="report-links">
        {report.text && !whole && (
          <button type="button" onClick={() => setWhole(true)}>
            Ler a matéria aqui
          </button>
        )}
        <a href={report.url} target="_blank" rel="noopener noreferrer">
          Abrir no site do jornal
        </a>
      </div>
    </li>
  );
}

export function ReportsDialog({ story, onClose }: { story: Story; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [now] = useState(() => Date.now());

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className="reports"
      aria-labelledby="reports-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <header>
        <h2 id="reports-title">{story.reports.length > 1 ? "Como cada jornal contou" : "O que diz o jornal"}</h2>
        <button type="button" className="news-icon" onClick={onClose} aria-label="Fechar">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </header>
      <ul>
        {story.reports.map((report) => (
          <Report key={report.url} report={report} now={now} />
        ))}
      </ul>
    </dialog>
  );
}
