import { useEffect, useRef, useState } from "react";
import { alertPeriod, LEVEL_NAMES } from "../lib/alerts";
import { WeatherAlert } from "../lib/types";

interface Props {
  alerts: WeatherAlert[];
  utcOffsetSeconds: number;
  now: number;
}

const Sign = () => (
  <svg className="alert-sign" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 3.5L22 20.5H2z" />
    <path d="M12 10v4.5M12 17.4v.1" />
  </svg>
);

/** Faixa com o aviso mais importante do INMET; tocar mostra todos, com riscos e recomendações. */
export function Alerts({ alerts, utcOffsetSeconds, now }: Props) {
  const [open, setOpen] = useState(false);
  const current = alerts.filter((alert) => Date.parse(alert.ends) > now);
  const [first, ...others] = current;
  if (!first) return null;

  return (
    <>
      <button
        type="button"
        className="alert-band"
        data-level={first.level}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        <span>
          <Sign />
          <span>
            <b>
              {LEVEL_NAMES[first.level]}: {first.title.toLowerCase()}
            </b>
            <small>
              {alertPeriod(first, now, utcOffsetSeconds)}
              {others.length > 0 && ` e mais ${others.length} ${others.length === 1 ? "aviso" : "avisos"}`}
            </small>
          </span>
          <svg className="chevron" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8 5l5 5-5 5" />
          </svg>
        </span>
      </button>
      {open && (
        <AlertsDialog alerts={current} utcOffsetSeconds={utcOffsetSeconds} now={now} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function AlertsDialog({ alerts, utcOffsetSeconds, now, onClose }: Props & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className="city-dialog"
      aria-labelledby="alerts-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialogRef.current && onClose()}
    >
      <div className="city-dialog-content alerts-content">
        <header>
          <h2 id="alerts-title">Avisos do INMET</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar">
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="city-dialog-scroll">
          {alerts.map((alert) => (
            <article key={alert.id} className="alert">
              <span className="alert-level" data-level={alert.level}>
                {LEVEL_NAMES[alert.level]}
              </span>
              <h3>{alert.title}</h3>
              <p className="alert-period">{alertPeriod(alert, now, utcOffsetSeconds)}</p>
              {alert.risks.map((risk) => (
                <p key={risk}>{risk}</p>
              ))}
              {alert.advice.length > 0 && (
                <>
                  <h4>O que fazer</h4>
                  <ul>
                    {alert.advice.map((advice) => (
                      <li key={advice}>{advice}</li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          ))}
          <p>
            Fonte: Instituto Nacional de Meteorologia.{" "}
            <a href="https://avisos.inmet.gov.br/" target="_blank" rel="noopener noreferrer">
              Ver no site do INMET
            </a>
          </p>
        </div>
      </div>
    </dialog>
  );
}
