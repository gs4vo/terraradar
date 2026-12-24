import { useMemo, useState } from "react";
import { rankActivities } from "../lib/activities";
import { HourForecast } from "../lib/types";

const SHOWN = 4;

const ICONS: Record<string, string> = {
  run: "M4 20l5-4 2-5-4 1-2 3M11 11l4 3-1 6M11 11l2-4 3 3h4M13.2 4a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0",
  laundry: "M2 5c6 2 14 2 20 0M7 6.5l-3 3 2 2v8h10v-8l2-2-3-3c-1 2-7 2-8 0z",
  beach: "M2 18c2-2 4-2 6 0s4 2 6 0 4-2 6 0M12 14V5M4 9c2-6 14-6 16 0-5-2-11-2-16 0z",
  dog: "M12 12c-3 0-5.5 3.5-5.5 5.7 0 1.7 1.3 2.5 2.7 2.5 1.1 0 1.8-.5 2.8-.5s1.7.5 2.8.5c1.4 0 2.7-.8 2.7-2.5 0-2.2-2.5-5.7-5.5-5.7zM9 4.5v3M15 4.5v3M4.5 9.5l.8 2.5M19.5 9.5l-.8 2.5",
  barbecue: "M4 11h16a8 6.5 0 0 1-16 0zM8.5 16.5L6 21.5M15.5 16.5l2.5 5M8.5 7.5q-1.5-2 0-4M12 7.5q-1.5-2 0-4M15.5 7.5q-1.5-2 0-4",
  car: "M3 17v-4.5l2.5-1.5L7.5 6h9l2 5 2.5 1.5V17zM6 17v2.5M18 17v2.5M6.5 14h2M15.5 14h2M6 11h12",
  sleep: "M4 3h16v18H4zM12 3v18M4 12h16"
};

export function Activities({ hours, onPick }: { hours: HourForecast[]; onPick: (hour: number) => void }) {
  const [all, setAll] = useState(false);
  const activities = useMemo(() => rankActivities(hours), [hours]);

  return (
    <>
      <ul className="activities">
        {activities.slice(0, all ? undefined : SHOWN).map((activity) => {
          const top = Math.max(...activity.scores, 0.01);
          return (
            <li key={activity.id}>
              <button type="button" onClick={() => onPick(activity.best)} disabled={!activity.good}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={ICONS[activity.id]} />
                </svg>
                <span>
                  <b>{activity.name}</b>
                  <small>{activity.when}</small>
                  {activity.why && <small>{activity.why}</small>}
                </span>
                <span className="bars" aria-hidden="true">
                  {activity.scores.map((score, hour) => (
                    <i
                      key={hour}
                      className={activity.good && hour >= activity.from && hour <= activity.to ? "best" : undefined}
                      style={{ height: `${Math.max(10, (score / Math.max(top, 0.6)) * 100)}%` }}
                    />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button type="button" className="more-button" onClick={() => setAll(!all)} aria-expanded={all}>
        {all ? "Mostrar menos" : `Mostrar mais ${activities.length - SHOWN}`}
      </button>
    </>
  );
}
