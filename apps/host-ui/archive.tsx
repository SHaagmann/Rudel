import { useState } from "react";
import { X, Trash2 } from "lucide-react";
import { roles, type RecordView } from "../../packages/shared";
export function Archive({
  history,
  close,
  clear,
}: {
  history: RecordView[];
  close: () => void;
  clear: () => void;
}) {
  const [confirm, ask] = useState(false);
  const totals = new Map<
    string,
    { played: number; won: number; alive: number }
  >();
  const factions = new Map<string, number>();
  for (const h of history) {
    factions.set(h.winner, (factions.get(h.winner) ?? 0) + 1);
    for (const p of h.roster ?? []) {
      if (p.bot) continue;
      const entry = totals.get(p.name) ?? { played: 0, won: 0, alive: 0 };
      entry.played++;
      entry.won += Number(p.won);
      entry.alive += Number(p.alive);
      totals.set(p.name, entry);
    }
  }
  return (
    <div className="shade">
      <section
        className="panel settings stack archive"
        role="dialog"
        aria-modal="true"
        aria-label="Chronik"
      >
        <div className="row">
          <h2>Chronik</h2>
          <button className="icon" aria-label="Schließen" onClick={close}>
            <X />
          </button>
        </div>
        {!history.length ? (
          <p>Noch keine abgeschlossenen Runden.</p>
        ) : (
          <>
            <div className="grid">
              {[...factions].map(([name, n]) => (
                <div key={name} className="guidance">
                  <h3>{name}</h3>
                  {n} von {history.length}{" "}
                  {history.length === 1 ? "Runde" : "Runden"}
                </div>
              ))}
            </div>
            {totals.size > 0 && (
              <>
                <h3>Statistik nach Namen</h3>
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Spiele</th>
                      <th>Siege</th>
                      <th>Überlebt</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...totals]
                      .sort((a, b) => b[1].won - a[1].won)
                      .map(([name, v]) => (
                        <tr key={name}>
                          <td>{name}</td>
                          <td>{v.played}</td>
                          <td>{v.won}</td>
                          <td>{v.alive}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                <small>
                  Gleich geschriebene Namen zählen zusammen. Ältere Runden ohne
                  Rollenliste fehlen in der Personenstatistik.
                </small>
              </>
            )}
            <h3>Runden</h3>
            {history.map((h, i) => (
              <details key={h.date + i}>
                <summary>
                  {new Date(h.date).toLocaleString("de-DE")} · {h.winner} ·{" "}
                  {h.solo ? "Solorunde" : h.players + " Plätze"}
                </summary>
                <p>
                  {h.mode} · {h.nights} Nächte{" "}
                  {h.duration != null &&
                    "· " +
                      Math.floor(h.duration / 60) +
                      " min " +
                      (h.duration % 60) +
                      " s"}
                </p>
                {h.mvp && <b className="gold">MVP · {h.mvp}</b>}
                {h.roster?.map((p) => (
                  <p key={p.name}>
                    {p.name}
                    {p.bot ? " (Bot)" : ""} · {roles[p.role][0]}{" "}
                    {p.won ? " · Sieg" : ""}
                  </p>
                ))}
                {h.awards.map((a) => (
                  <p key={a}>{a}</p>
                ))}
                {h.log?.map((a, i) => (
                  <small key={i}>{a}</small>
                ))}
              </details>
            ))}
            <button
              onClick={() => (confirm ? (clear(), ask(false)) : ask(true))}
            >
              <Trash2 />
              {confirm ? "Alle Einträge endgültig löschen" : "Chronik löschen"}
            </button>
            {confirm && <button onClick={() => ask(false)}>Abbrechen</button>}
          </>
        )}
      </section>
    </div>
  );
}
