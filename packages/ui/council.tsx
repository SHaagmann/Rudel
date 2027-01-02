import { useState } from "react";
import type { PublicView, Speech } from "../shared";
import { Avatar } from "./common";

export function Council({
  s,
  id,
  speak,
}: {
  s: PublicView;
  id?: string;
  speak?: (speech: Speech) => void;
}) {
  const [picked, select] = useState("");
  if (!s.debate) return null;
  const alive = s.people.filter((p) => p.alive);
  const others = alive.filter((p) => p.id !== id);
  const target = others.find((p) => p.id === picked)?.id ?? others[0]?.id;
  const canSpeak =
    id &&
    speak &&
    target &&
    alive.some((p) => p.id === id && !p.bot) &&
    !s.speakers?.includes(id);
  return (
    <section className="council stack">
      <div className="eyebrow">Stimmen aus dem Dorf</div>
      <div aria-live="polite">
        {s.debate.map((line, i) => {
          const person = s.people.find((p) => p.id === line.id)!;
          return (
            <div key={i} className="remark">
              <Avatar i={person.avatar} />
              <span>
                <b className="gold">
                  {person.name}
                  {person.bot ? " · Bot" : ""}
                </b>{" "}
                {line.text}
              </span>
            </div>
          );
        })}
      </div>
      {canSpeak && (
        <>
          <small>
            Ein Beitrag pro Tag. Wer sich als Seher ausgibt, riskiert einen
            Angriff.
          </small>
          <div className="opinions">
            <select
              disabled={s.paused}
              aria-label="Über wen sprichst du?"
              value={target}
              onChange={(e) => select(e.target.value)}
            >
              {others.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.bot ? " (Bot)" : ""}
                </option>
              ))}
            </select>
            {(["accuse", "defend", "vision"] as const).map((kind, i) => (
              <button
                key={kind}
                disabled={s.paused}
                onClick={() => speak({ kind, turn: s.turn, target })}
              >
                {["Anklagen", "Verteidigen", "Als Seher anklagen"][i]}
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
