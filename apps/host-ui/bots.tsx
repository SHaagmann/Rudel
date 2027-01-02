import { useState, useEffect } from "react";
import { Bot, ChevronRight, RotateCcw, Shuffle } from "lucide-react";
import {
  roles,
  phases,
  isWolf,
  type PublicView,
  type Command,
  type Role,
  type PrivateView,
  type Action,
} from "../../packages/shared";
import { Portrait, Roster, Result } from "../../packages/ui/common";
import { Council } from "../../packages/ui/council";
import { Actions } from "../player-ui";

type Props = { s: PublicView; send: (cmd: Command) => void };

export function BotSeats({ s, send }: Props) {
  const [size, select] = useState(9);
  const count = s.people.length,
    bots = s.people.filter((p) => p.bot).length;
  const target = Math.max(size, count);
  const set = (total: number) => send({ cmd: "bots", total });
  return (
    <section className="panel stack botSeats">
      <div className="row">
        <b>
          <Bot /> Bots
        </b>
        <small>
          {count - bots} am Tisch oder Handy · {bots} Bots
        </small>
      </div>
      <div className="row">
        <button disabled={count >= 20} onClick={() => send({ cmd: "addBot" })}>
          + Bot
        </button>
        <select
          aria-label="Zielgröße des Dorfs"
          disabled={count >= 20}
          value={target}
          onChange={(e) => select(Number(e.target.value))}
        >
          {Array.from({ length: 16 }, (_, i) => i + 5)
            .filter((n) => n >= count)
            .map((n) => (
              <option key={n} value={n}>
                {n} Plätze
              </option>
            ))}
        </select>
        <button disabled={count >= target} onClick={() => set(target)}>
          Auffüllen
        </button>
        {bots > 0 && (
          <button className="plain" onClick={() => set(0)}>
            Bots entfernen
          </button>
        )}
      </div>
      <small>
        Die Zielgröße zählt alle Plätze. Bots spielen ihre Rollen selbst und
        stimmen mit ab.
      </small>
    </section>
  );
}

export function SoloSetup({
  s,
  send,
  back,
  paired,
}: Props & { back: () => void; paired: boolean }) {
  const [role, pick] = useState<Role>();
  const blocked = s.people.some((p) => !p.bot) || paired;
  return (
    <section className="soloSetup panel">
      <div className="stack">
        <div className="eyebrow">Solorunde · 8 Bots · 2 Wölfe</div>
        {role ? (
          <Portrait role={role} />
        ) : (
          <Shuffle size={52} className="gold" />
        )}
        <h2>{role ? roles[role][0] : "Deine Karte"}</h2>
        <p>
          {role
            ? roles[role][1]
            : "Ziehe eine zufällige Karte oder wähle deine Rolle. Du spielst als Robin direkt am PC, ohne Handy und ohne Zeitlimit."}
        </p>
        {blocked && (
          <small>
            Für eine Solorunde muss die Lobby frei und die Handy-Spielleitung
            getrennt sein.
          </small>
        )}
        <button
          className="primary"
          disabled={blocked}
          onClick={() => send({ cmd: "solo", turn: s.turn, role })}
        >
          Solorunde starten <ChevronRight />
        </button>
        <button className="plain" onClick={back}>
          Zurück
        </button>
      </div>
      <div className="stack">
        <div className="row">
          <h3>Rolle wählen</h3>
          <button aria-pressed={!role} onClick={() => pick(undefined)}>
            <Shuffle /> Zufällig
          </button>
        </div>
        <div className="rolePicker">
          {(Object.keys(roles) as Role[]).map((r) => (
            <button key={r} aria-pressed={role === r} onClick={() => pick(r)}>
              <Portrait role={r} />
              {roles[r][0]}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SoloRound({
  s,
  send,
  me,
  back,
}: Props & { me: PrivateView; back: () => void }) {
  const [confirm, ask] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    ask(false);
  }, [s.turn]);
  const self = s.people.find((p) => p.id === me.id);
  if (!self || !me.role || me.turn !== s.turn) return null;
  const role = me.role,
    hasAction = me.options.length > 0;
  if (s.phase === "end") {
    const won =
      s.winner ===
      (isWolf(role) ? "Das Rudel" : role === "fool" ? "Der Narr" : "Das Dorf");
    return (
      <>
        <div className="panel row">
          <div>
            <div className="eyebrow">
              Solorunde · {s.night} {s.night === 1 ? "Nacht" : "Nächte"}
            </div>
            <h2>{s.message}</h2>
            {s.winner !== "Abgebrochen" && s.winner !== "Unentschieden" && (
              <b className="gold">
                {won ? "Du hast gewonnen!" : "Du hast verloren."}
              </b>
            )}
          </div>
          <button className="primary" onClick={back}>
            <RotateCcw /> Zurück zum Hauptmenü
          </button>
        </div>
        <Result s={s} />
      </>
    );
  }
  const action = (a: Action) => send({ cmd: "soloAct", action: a });
  return (
    <div className="soloBoard">
      <section
        className="panel stack soloPlay"
        data-phase={s.phase}
        data-turn={s.turn}
      >
        <div className="eyebrow">
          Solorunde · {s.night ? "Runde " + s.night : "Start"}
        </div>
        <h2>{phases[s.phase]}</h2>
        <div>{s.message}</div>
        {!!s.tally.length && <p>{s.tally.join(" · ")}</p>}
        {!self.alive && !hasAction && (
          <b className="gold">Du bist ausgeschieden und schaust jetzt zu.</b>
        )}
        {s.phase === "cards" && (
          <div className="soloCard center">
            <Portrait role={role} />
            <h2>{roles[role][0]}</h2>
            <p>{roles[role][1]}</p>
          </div>
        )}
        <Council
          s={s}
          id={me.id}
          speak={(speech) => send({ cmd: "speak", id: me.id, speech })}
        />
        {s.phase === "cards" ? (
          <button
            className="primary"
            onClick={() => action({ turn: s.turn, kind: "ready", ids: [] })}
          >
            Nacht beginnen <ChevronRight />
          </button>
        ) : hasAction ? (
          <Actions key={s.turn} s={s} me={me} act={action} />
        ) : (
          <button
            className="primary"
            onClick={() => send({ cmd: "next", turn: s.turn })}
          >
            {s.phase === "talk" ? "Zur Abstimmung" : "Weiter"} <ChevronRight />
          </button>
        )}
        {!self.alive && !hasAction && (
          <button onClick={() => send({ cmd: "finishSolo", turn: s.turn })}>
            Direkt zur Auflösung
          </button>
        )}
        {confirm ? (
          <div className="row">
            <button onClick={() => send({ cmd: "stop", turn: s.turn })}>
              Ja, beenden
            </button>
            <button onClick={() => ask(false)}>Abbrechen</button>
          </div>
        ) : (
          <button className="plain" onClick={() => ask(true)}>
            Runde beenden
          </button>
        )}
      </section>
      <aside className="panel stack soloNotes">
        <div className="row">
          <Portrait role={role} />
          <div className="grow">
            <small>Robin · Deine Rolle</small>
            <h3>{roles[role][0]}</h3>
          </div>
        </div>
        {s.phase !== "cards" && <small>{roles[role][1]}</small>}
        {!!me.pack.length && (
          <b className="gold">Dein Rudel · {me.pack.join(", ")}</b>
        )}
        {me.notes
          .slice()
          .reverse()
          .map((n, i) => (
            <div className="note" key={i}>
              {n}
            </div>
          ))}
        <small>
          Nachtaktionen der Bots laufen automatisch. Du bestimmst das Tempo.
        </small>
        {!!s.history.length && (
          <details>
            <summary>Chronik der Runde</summary>
            {s.history.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
          </details>
        )}
      </aside>
      <Roster s={s} />
    </div>
  );
}
