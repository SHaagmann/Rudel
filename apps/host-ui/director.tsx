import { useEffect, useState } from "react";
import {
  ChevronRight,
  Eye,
  EyeOff,
  UserPlus,
  Mic,
  Check,
  LockKeyhole,
} from "lucide-react";
import { Actions, labels } from "../player-ui";
import { Council } from "../../packages/ui/council";
import {
  phases,
  roles,
  avatars,
  type Role,
  type Command,
  type PublicView,
  type DirectorView,
  type Phase,
} from "../../packages/shared";
import { Portrait, Timer } from "../../packages/ui/common";
import { deck } from "../../packages/engine/deck";
type Props = { s: PublicView; send: (c: Command) => void };

export function Mode({ s, send, remote }: Props & { remote?: boolean }) {
  const director = s.rules.director;
  return (
    <section className="panel stack">
      <div className="row">
        <div>
          <div className="eyebrow">Spielleitung</div>
        </div>
        {!remote && (
          <div className="seg">
            <button
              aria-pressed={!director}
              onClick={() =>
                send({
                  cmd: "configure",
                  rules: { ...s.rules, director: false },
                })
              }
            >
              Automatisch
            </button>
            <button
              aria-pressed={director}
              onClick={() =>
                send({
                  cmd: "configure",
                  rules: { ...s.rules, director: true },
                })
              }
            >
              <Mic size={18} />
              Manuell
            </button>
          </div>
        )}
      </div>
      <small>
        {director
          ? "Die Spielleitung sieht alle Rollen am PC und auf dem gekoppelten Handy. Handys und Plätze am Tisch lassen sich kombinieren."
          : "RUDEL moderiert für euch. Du kannst selbst per Handy mitspielen."}
      </small>
      {director && <Table {...{ s, send }} />}
    </section>
  );
}
function Table({ s, send }: Props) {
  const [name, set] = useState(""),
    [cards, assign] = useState<Record<string, Role>>();
  const key = s.people.map((p) => p.id).join() + JSON.stringify(s.rules);
  useEffect(() => assign(undefined), [key]);
  function fill() {
    let list: Role[];
    try {
      list = deck(s.rules, s.people.length, Math.random);
    } catch {
      list = s.people.map((_, i) => (i ? "villager" : "wolf"));
    }
    assign(Object.fromEntries(s.people.map((p, i) => [p.id, list[i]])));
  }
  return (
    <>
      <form
        className="seats"
        onSubmit={(e) => {
          e.preventDefault();
          send({ cmd: "seat", name, avatar: s.people.length % avatars.length });
          set("");
        }}
      >
        <input
          aria-label="Name am Tisch"
          placeholder="Name ohne Handy"
          maxLength={20}
          type="text"
          value={name}
          onChange={(e) => set(e.target.value)}
        />
        <button disabled={!name.trim() || s.people.length >= 20}>
          <UserPlus /> Hinzufügen
        </button>
      </form>
      <small>
        Gib Personen ohne Handy ihre Rolle verdeckt bekannt und trage ihre
        Entscheidungen ein.
      </small>
      {s.people.length >= 5 && (
        <button onClick={() => (cards ? assign(undefined) : fill())}>
          {cards ? "Zuteilung verwerfen" : "Rollen selbst zuteilen"}
        </button>
      )}
      {cards && (
        <div className="stack">
          <small>
            Die Auswahl ersetzt die Rollenverteilung dieser Runde. Für eine
            zufällige Runde die Zuteilung verwerfen.
          </small>
          {s.people.map((p) => (
            <label key={p.id} className="assign">
              {p.name}
              {p.bot ? " (Bot)" : ""}
              <select
                value={cards[p.id] ?? "villager"}
                onChange={(e) =>
                  assign({ ...cards, [p.id]: e.target.value as Role })
                }
              >
                {Object.entries(roles).map(([id, [label]]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <button
            className="primary"
            onClick={() =>
              send({
                cmd: "deal",
                turn: s.turn,
                cards: s.people.map((p) => ({ id: p.id, role: cards[p.id] })),
              })
            }
          >
            Mit dieser Zuteilung starten <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
}
const guide: Partial<Record<Phase, string>> = {
  cards:
    "Verteile die Rollen verdeckt. Für Plätze am Tisch kannst du den Erhalt selbst bestätigen. Stelle sicher, dass alle ihr Ziel kennen.",
  dusk: "Bitte alle, die Augen zu schließen. Lies das Ereignis laut vor, falls eines angezeigt wird.",
  pair: "Lass Amor zwei Personen auswählen. Teile ihnen anschließend diskret mit, mit wem sie verbunden sind.",
  watch:
    "Rufe die Rollen der Nachtwache einzeln auf. Zeige Seher und Medium die Antworten heimlich. Lass alle die Augen wieder schließen.",
  hunt: "Lass die Wölfe ein Opfer bestimmen. Bei Stimmengleichheit entfällt der Angriff. Der Alpha kann eine Verwandlung versuchen.",
  potion:
    "Zeige der Hexe diskret, wer bedroht ist. Sie darf höchstens einen Trank einsetzen.",
  dawn: "Wecke das Dorf und lies das öffentliche Ergebnis vor. Behalte Schutz und Tränke für dich.",
  talk: "Eröffne die Diskussion und achte darauf, dass alle Lebenden zu Wort kommen.",
  vote: "Lass die Lebenden wählen. Geheime Handystimmen bleiben auch hier verdeckt. Tischstimmen kannst du selbst eintragen.",
  runoff:
    "Lass erneut zwischen den Führenden wählen. Bei erneutem Gleichstand bleibt die Gruppe vollständig.",
  verdict: "Verkünde die Wahl. Beachte mögliche letzte Worte.",
  shot: "Gib dem Jäger Gelegenheit für einen letzten Schuss, bevor die Runde ausgewertet wird.",
};
export function Director({ s, send, view }: { view: DirectorView } & Props) {
  const [open, show] = useState(false),
    [active, pick] = useState(""),
    [notice, setNotice] = useState(""),
    [confirm, setConfirm] = useState(false);
  useEffect(() => {
    pick("");
    setNotice("");
    setConfirm(false);
  }, [s.turn]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) show(false);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  const name = (id?: string) => s.people.find((p) => p.id === id)?.name;
  const pending = view.members.filter(
    (m) => m.options.length && !s.people.find((p) => p.id === m.id)?.bot,
  );
  const member =
    view.members.find((m) => m.id === active) ?? pending[0] ?? view.members[0];
  const next = () => send({ cmd: "next", turn: s.turn });
  return (
    <section className="director stack">
      <div className="row">
        <div>
          <div className="eyebrow">
            <LockKeyhole size={15} /> Private Spielleitung ·{" "}
            {s.night ? "Runde " + s.night : "Start"}
          </div>
          <h2>{phases[s.phase]}</h2>
        </div>
        <Timer s={s} />
        <button onClick={() => show(!open)}>
          {open ? <EyeOff /> : <Eye />}
          {open ? "Rollen verbergen" : "Rollen einblenden"}
        </button>
      </div>
      <div className="guidance">
        <b>{s.message}</b>
        <p>{guide[s.phase]}</p>
        {s.event && <div className="gold">{s.event}</div>}
        {!!s.tally.length && <p>{s.tally.join(" · ")}</p>}
        <div className="row">
          <span>
            {pending.length === 1
              ? "Eine Entscheidung offen"
              : pending.length
                ? pending.length + " Entscheidungen offen"
                : "Keine offenen Entscheidungen"}
          </span>
          <button
            className="primary"
            disabled={s.paused}
            onClick={() =>
              pending.length && !confirm ? setConfirm(true) : next()
            }
          >
            {confirm && pending.length ? "Trotzdem weiter" : "Nächste Phase"}{" "}
            <ChevronRight />
          </button>
          {confirm && pending.length > 0 && (
            <button onClick={() => setConfirm(false)}>Zurück</button>
          )}
        </div>
      </div>
      {s.debate && (
        <section className="panel">
          <Council
            key={s.turn + member.id}
            s={s}
            id={
              open && s.people.find((p) => p.id === member.id)?.table
                ? member.id
                : undefined
            }
            speak={(speech) => send({ cmd: "speak", id: member.id, speech })}
          />
        </section>
      )}
      <form
        className="seats"
        onSubmit={(e) => {
          e.preventDefault();
          send({ cmd: "announce", turn: s.turn, text: notice });
        }}
      >
        <input
          aria-label="Öffentliche Ansage"
          type="text"
          placeholder="Ansage für alle Bildschirme"
          maxLength={160}
          value={notice}
          onChange={(e) => setNotice(e.target.value)}
        />
        <button>Ansage zeigen</button>
      </form>
      {s.announcement && (
        <div className="notice row">
          {s.announcement}
          <button
            onClick={() => {
              setNotice("");
              send({ cmd: "announce", turn: s.turn, text: "" });
            }}
          >
            Ausblenden
          </button>
        </div>
      )}
      {open ? (
        <div className="directorGrid">
          <div className="panel">
            <div className="eyebrow">Rollen und Aktionen</div>
            <div className="members">
              {view.members.map((m) => {
                const p = s.people.find((p) => p.id === m.id)!;
                return (
                  <button
                    key={m.id}
                    aria-pressed={m.id === member.id}
                    onClick={() => {
                      pick(m.id);
                      if (matchMedia("(max-width: 850px)").matches)
                        document
                          .getElementById("selected-member")
                          ?.scrollIntoView({ block: "start" });
                    }}
                  >
                    <Portrait role={m.role!} />
                    <span className="grow">
                      {p.name}
                      <small>
                        {roles[m.role!][0]} ·{" "}
                        {!p.alive
                          ? "Ausgeschieden"
                          : p.bot
                            ? "Bot"
                            : p.table
                              ? "Tisch"
                              : p.online
                                ? "Online"
                                : "Offline"}
                      </small>
                    </span>
                    {m.sent ? (
                      <Check />
                    ) : m.options.length ? (
                      <b className="gold">Offen</b>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="stack" id="selected-member">
            <div className="panel stack">
              <div className="eyebrow">{roles[member.role!][0]}</div>
              <h3>{name(member.id)}</h3>
              <small>{roles[member.role!][1]}</small>
              {member.notes.map((note, i) => (
                <div className="note" key={i}>
                  {note}
                </div>
              ))}
              {!!member.pack.length && <p>Rudel · {member.pack.join(", ")}</p>}
              {member.sent ? (
                <p>
                  {member.kind ? labels[member.kind] + " · " : ""}
                  {member.sent}
                </p>
              ) : s.people.find((p) => p.id === member.id)?.bot &&
                member.options.length > 0 ? (
                <p>Der Bot wartet auf die Wahl des Rudels.</p>
              ) : (
                member.options.length > 0 && (
                  <Actions
                    key={s.turn + member.id}
                    s={s}
                    me={member}
                    act={(action) => {
                      send({ cmd: "play", id: member.id, action });
                      pick("");
                    }}
                  />
                )
              )}
            </div>
            <section className="panel">
              <h3>Geheime Hinweise</h3>
              <p>Paar · {view.lovers.map(name).join(" & ") || "–"}</p>
              <p>Geschützt · {name(view.protected) ?? "–"}</p>
              <p>Rabenstimme · {name(view.mark) ?? "–"}</p>
              <p>Angriff · {name(view.victim) ?? "–"}</p>
              <p>
                Verbraucht ·{" "}
                {view.spent.map((k) => labels[k]).join(", ") || "–"}
              </p>
            </section>
          </div>
        </div>
      ) : (
        <small>
          Die Rollen sind verdeckt. Die Zeit dient zur Orientierung. Erst
          „Nächste Phase“ schließt die Eingabe.
        </small>
      )}
    </section>
  );
}
