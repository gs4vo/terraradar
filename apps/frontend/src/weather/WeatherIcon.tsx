import { describe } from "../lib/weatherCode";

const Cloud = () => (
  <path d="M9 24a6 6 0 0 1 .6-12 8 8 0 0 1 15-1A6.6 6.6 0 0 1 24 24z" fill="#e9f1f5" stroke="#8fa9b6" strokeWidth=".8" />
);
const Sun = () => <circle cx="16" cy="16" r="8" fill="#ffc63d" stroke="#e29a00" strokeWidth=".8" />;
const Moon = () => (
  <path d="M20 6a10.5 10.5 0 1 0 7 15A11 11 0 0 1 20 6z" fill="#ffe7a3" stroke="#c99f3a" strokeWidth=".8" />
);

export function WeatherIcon({ code, isDay = true }: { code: number; isDay?: boolean }) {
  const { label, sky } = describe(code);
  const star = isDay ? <Sun /> : <Moon />;
  const raised = (
    <g transform="translate(0 -3)">
      <Cloud />
    </g>
  );
  return (
    <svg className="weather-icon" viewBox="0 0 32 32" role="img" aria-label={label}>
      {sky === "sun" && star}
      {sky === "partly" && (
        <>
          <g transform="translate(9 -3) scale(.72)">{star}</g>
          <Cloud />
        </>
      )}
      {sky === "cloud" && <Cloud />}
      {sky === "fog" && (
        <>
          {raised}
          <path d="M7 25h15M11 29h14" stroke="#c5d5dc" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {sky === "rain" && (
        <>
          {raised}
          <path d="M11 24l-2 5M17 24l-2 5M23 24l-2 5" stroke="#4aa8e8" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}
      {sky === "snow" && (
        <>
          {raised}
          <path d="M10 25v.1M16 28v.1M22 25v.1" stroke="#fff" strokeWidth="3.6" strokeLinecap="round" />
        </>
      )}
      {sky === "storm" && (
        <>
          {raised}
          <path d="M17 19l-5 7h4l-2 5 6-7h-4l3-5z" fill="#ffb800" stroke="#b97f00" strokeWidth=".6" />
        </>
      )}
    </svg>
  );
}
