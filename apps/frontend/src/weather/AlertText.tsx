/** Riscos e recomendações de um aviso, com as palavras do INMET. */
export function AlertText({ risks, advice }: { risks: string[]; advice: string[] }) {
  return (
    <>
      {risks.map((risk) => (
        <p key={risk}>{risk}</p>
      ))}
      {advice.length > 0 && (
        <>
          <h4>O que fazer</h4>
          <ul>
            {advice.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
