import { useState } from "react";
import {
  extras,
  events,
  type Command,
  type Profile,
  modes,
  preset,
  roles,
  type Rules,
} from "../../packages/shared";
import { X } from "lucide-react";
import { Narration } from "./narration";
const switches = {
  autoPause: "Bei Verbindungsverlust pausieren",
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
  profiles,
  send,
  save,
  close,
}: {
  rules: Rules;
  profiles: Profile[];
  send: (c: Command) => void;
  save: (r: Rules) => void;
  close: () => void;
}) {
  const [r, set] = useState(rules);
  const [name, label] = useState("");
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
        <details>
          <summary>Regelvorlagen ({profiles.length})</summary>
          <p>
            Eine Vorlage speichert den aktuellen Entwurf einschließlich der Ton-
            und Anzeigewahl.
          </p>
          <div className="seats">
            <input
              type="text"
              aria-label="Vorlagenname"
              maxLength={36}
              placeholder="Meine Runde"
              value={name}
              onChange={(e) => label(e.target.value)}
            />
            <button
              disabled={!name.trim()}
              onClick={() => send({ cmd: "savePreset", name, rules: r })}
            >
              {profiles.some(
                (p) => p.name.toLowerCase() === name.trim().toLowerCase(),
              )
                ? "Ersetzen"
                : "Speichern"}
            </button>
          </div>
          {profiles.map((p) => (
            <div key={p.name} className="row">
              <button
                onClick={() => {
                  label(p.name);
                  set(p.rules);
                }}
              >
                {p.name} laden
              </button>
              <button
                onClick={() => send({ cmd: "deletePreset", name: p.name })}
              >
                Löschen
              </button>
            </div>
          ))}
        </details>
        <label>
          Spielleitung
          <select
            value={r.director ? "human" : "auto"}
            onChange={(e) =>
              set({ ...r, director: e.target.value === "human" })
            }
          >
            <option value="auto">Automatisch · selbst mitspielen</option>
            <option value="human">Manuell · alle Rollen einsehen</option>
          </select>
        </label>
        <label>
          Spielmodus
          <select
            value={r.mode}
            onChange={(e) =>
              set({
                ...preset(e.target.value as Rules["mode"]),
                director: r.director,
                theme: r.theme,
                musicTheme: r.musicTheme,
                autoPause: r.autoPause,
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
        <details>
          <summary>Rollen und Fähigkeiten</summary>
          {Object.entries(roles).map(([id, [label, text]]) => (
            <p key={id}>
              <b className="gold">{label}</b> · {text}
            </p>
          ))}
        </details>
        <h3>Zeit pro Phase</h3>
        {r.director && (
          <small>Die manuelle Spielleitung entscheidet ohne feste Frist.</small>
        )}
        {slide("discussion", "Diskussion", 30, 300)}
        {slide("vote", "Abstimmung", 15, 90)}
        {slide("night", "Nachtaktion", 10, 120)}
        <h3>Regeln</h3>
        {(Object.keys(switches) as (keyof typeof switches)[])
          .filter((k) => !r.director || k !== "manual")
          .map((k) => (
            <label key={k} className="row">
              {switches[k]}
              <input
                type="checkbox"
                checked={r[k]}
                onChange={() => set({ ...r, [k]: !r[k] })}
              />
            </label>
          ))}
        {r.random && (
          <>
            <b>Aktive Ereignisse</b>
            <div className="grid">
              {events.map((ev) => (
                <button
                  key={ev}
                  disabled={
                    r.eventPool.length === 1 && r.eventPool.includes(ev)
                  }
                  aria-pressed={r.eventPool.includes(ev)}
                  onClick={() =>
                    set({
                      ...r,
                      eventPool: r.eventPool.includes(ev)
                        ? r.eventPool.filter((v) => v !== ev)
                        : [...r.eventPool, ev],
                    })
                  }
                >
                  {ev}
                </button>
              ))}
            </div>
          </>
        )}
        <h3>Dorf und Ton</h3>
        {(["theme", "musicTheme"] as const).map((key) => (
          <label key={key}>
            {key === "theme" ? "Kulisse" : "Musik"}
            <select
              value={r[key]}
              onChange={(e) => set({ ...r, [key]: e.target.value })}
            >
              <option>Wolfswald</option>
              <option>Nebelklippen</option>
            </select>
          </label>
        ))}
        <Narration />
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
