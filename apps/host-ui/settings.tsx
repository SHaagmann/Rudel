import { useState } from "react";
import {
  extras,
  modes,
  preset,
  roles,
  type Rules,
} from "../../packages/shared";
import { X } from "lucide-react";
const switches = {
  manual: "Phasen manuell freigeben",
  reveal: "Rollen beim Ausscheiden zeigen",
  open: "Einzelstimmen offenlegen",
  runoff: "Stichwahl bei Gleichstand",
  peace: "Erster Rudelangriff ohne Folgen",
  lastWords: "Letzte Worte erlauben",
  random: "Zufallsereignisse",
  alphaRepeat: "Verwandlung jede Nacht erlauben",
  captions: "Untertitel anzeigen",
};
export function Settings({
  rules,
  save,
  close,
}: {
  rules: Rules;
  save: (r: Rules) => void;
  close: () => void;
}) {
  const [r, set] = useState(rules);
  function slide(
    key: "wolves" | "discussion" | "night" | "vote" | "speech" | "music" | "fx",
    name: string,
    min: number,
    max: number,
    unit = " s",
  ) {
    return (
      <label>
        {name}{" "}
        <b className="gold">
          {key === "wolves" && !r[key] ? "Auto" : r[key] + unit}
        </b>
        <input
          type="range"
          min={min}
          max={max}
          value={r[key]}
          onChange={(e) => set({ ...r, [key]: +e.target.value })}
        />
      </label>
    );
  }
  return (
    <div className="shade">
      <section
        className="panel settings stack"
        role="dialog"
        aria-modal="true"
        aria-label="Spielregeln"
      >
        <div className="row">
          <h2>Spielregeln</h2>
          <button className="icon" aria-label="Schließen" onClick={close}>
            <X />
          </button>
        </div>
        <label>
          Spielmodus
          <select
            value={r.mode}
            onChange={(e) =>
              set({
                ...preset(e.target.value as Rules["mode"]),
                music: r.music,
                fx: r.fx,
                speech: r.speech,
              })
            }
          >
            {modes.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        {slide("wolves", "Wölfe inkl. Alpha", 0, 9, "")}
        {r.mode !== "Chaos" && r.mode !== "Expertenmodus" && (
          <div className="grid">
            {extras.map((role) => (
              <button
                key={role}
                aria-pressed={r.extra.includes(role)}
                onClick={() =>
                  set({
                    ...r,
                    mode: "Eigene Regeln",
                    extra: r.extra.includes(role)
                      ? r.extra.filter((x) => x !== role)
                      : [...r.extra, role],
                  })
                }
              >
                {roles[role][0]}
              </button>
            ))}
          </div>
        )}
        {["Chaos", "Expertenmodus"].includes(r.mode) && (
          <small>
            Die Sonderrollen werden beim Start{" "}
            {r.mode === "Chaos" ? "zufällig" : "nach Gruppengröße"} gewählt.
          </small>
        )}
        <h3>Zeit pro Phase</h3>
        {slide("discussion", "Diskussion", 30, 300)}
        {slide("vote", "Abstimmung", 15, 90)}
        {slide("night", "Nachtaktion", 10, 120)}
        <h3>Regeln</h3>
        {(Object.keys(switches) as (keyof typeof switches)[]).map((k) => (
          <label key={k} className="row">
            {switches[k]}
            <input
              type="checkbox"
              checked={r[k]}
              onChange={() => set({ ...r, [k]: !r[k] })}
            />
          </label>
        ))}
        <h3>Ton am Dorfplatz</h3>
        {slide("speech", "Stimme", 0, 100, "%")}
        {slide("music", "Musik", 0, 100, "%")}
        {slide("fx", "Effekte", 0, 100, "%")}
        <button className="primary" onClick={() => save(r)}>
          Übernehmen
        </button>
      </section>
    </div>
  );
}
