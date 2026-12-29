import { useEffect, useState } from "react";
import {
  ChevronRight,
  Eye,
  EyeOff,
  Check,
  LockKeyhole,
  Vibrate,
} from "lucide-react";
import {
  Avatar,
  Brand,
  Portrait,
  Result,
  Timer,
} from "../../packages/ui/common";
import {
  avatars,
  isWolf,
  phases,
  roles,
  type Action,
  type Choice,
  type PrivateView,
  type PublicView,
} from "../../packages/shared";
type Props = {
  s: PublicView;
  me?: PrivateView;
  join: (r: { name: string; avatar: number }) => void;
  act: (a: Action) => void;
};
export const labels: Record<Choice, string> = {
  mark: "Rabenstimme vergeben",
  consult: "Geist befragen",
  bite: "Opfer wählen",
  convert: "Verwandlung versuchen",
  inspect: "Gesinnung prüfen",
  protect: "Person schützen",
  heal: "Heiltrank",
  poison: "Gifttrank",
  pair: "Zwei Herzen verbinden",
  vote: "Stimme abgeben",
  shoot: "Letzter Schuss",
  ready: "Rolle verstanden",
  skip: "Enthalten",
};
function Join({ s, join }: Pick<Props, "s" | "join">) {
  const [name, set] = useState(""),
    [avatar, select] = useState(0);
  return s.phase !== "lobby" ? (
    <>
      <h2>Runde läuft</h2>
      <p>Du kannst bei der nächsten Runde mitspielen.</p>
      <p>{phases[s.phase]}</p>
      <a className="spectate" href="/screen">
        Als Zuschauer zum Dorfplatz
      </a>
    </>
  ) : (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        join({ name, avatar });
      }}
    >
      <h2>Wer bist du?</h2>
      <label>
        Dein Name
        <input
          type="text"
          required
          autoComplete="nickname"
          maxLength={20}
          value={name}
          onChange={(e) => set(e.target.value)}
          placeholder="Name eingeben"
        />
      </label>
      <div>Dein Zeichen</div>
      <div className="avatars">
        {avatars.map((a, i) => (
          <button
            type="button"
            aria-label={a}
            aria-pressed={i === avatar}
            key={a}
            onClick={() => select(i)}
          >
            <Avatar i={i} />
          </button>
        ))}
      </div>
      <button
        className="primary"
        disabled={!name.trim() || s.people.length >= 20}
      >
        Dorf beitreten <ChevronRight />
      </button>
      <small>{s.people.length} von 20 Plätzen belegt</small>
      <a className="spectate" href="/screen">
        Nur zuschauen
      </a>
      {s.rules.director && (
        <small>
          Manuelle Spielleitung aktiv. Die Spielleitung sieht Rollen und
          Nachtaktionen. Geheime Einzelstimmen bleiben verborgen.
        </small>
      )}
    </form>
  );
}
export function Actions({
  s,
  me,
  act,
}: {
  s: PublicView;
  me: PrivateView;
  act: Props["act"];
}) {
  const options = me.options.filter((o) => o.kind !== "skip");
  const [kind, pick] = useState(options[0]?.kind),
    [ids, set] = useState<string[]>([]);
  const opt = options.find((o) => o.kind === kind) ?? options[0];
  if (!opt)
    return (
      <p>
        {me.sent ? "Bestätigt · " + me.sent : "Gerade ist keine Aktion nötig."}
      </p>
    );
  return (
    <div className="stack">
      {options.length > 1 ? (
        <div className="row">
          {options.map((o) => (
            <button
              key={o.kind}
              aria-pressed={o === opt}
              onClick={() => {
                pick(o.kind);
                set([]);
              }}
            >
              {labels[o.kind]}
            </button>
          ))}
        </div>
      ) : (
        <h3>{labels[opt.kind]}</h3>
      )}
      <div className="choices">
        {s.people
          .filter((p) => opt.targets.includes(p.id))
          .map((p) => (
            <button
              key={p.id}
              aria-pressed={ids.includes(p.id)}
              onClick={() =>
                set(
                  ids.includes(p.id)
                    ? ids.filter((i) => i !== p.id)
                    : [...ids, p.id].slice(-opt.count),
                )
              }
            >
              <Avatar i={p.avatar} />
              {p.name}
              {ids.includes(p.id) && <Check size={18} />}
            </button>
          ))}
      </div>
      <button
        className="primary"
        disabled={ids.length !== opt.count || s.paused}
        onClick={() => act({ turn: s.turn, kind: opt.kind, ids })}
      >
        Auswahl bestätigen
      </button>
      {me.options.some((o) => o.kind === "skip") && (
        <button
          disabled={s.paused}
          onClick={() => act({ turn: s.turn, kind: "skip", ids: [] })}
        >
          Enthalten
        </button>
      )}
    </div>
  );
}
export function Player({ s, me, join, act }: Props) {
  const [show, reveal] = useState(false),
    [buzz, vibrate] = useState(false);
  const self = s.people.find((p) => p.id === me?.id);
  useEffect(() => {
    reveal(false);
  }, [s.turn, me?.id]);
  useEffect(() => {
    if (buzz && me?.options.length && !s.paused) navigator.vibrate?.(150);
  }, [s.turn, buzz, !!me?.options.length, s.paused]);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) reveal(false);
    };
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);
  const role = me?.role;
  return (
    <main className="mobile">
      <header>
        <Brand />
        {!!navigator.vibrate && (
          <button
            className="icon"
            aria-label="Vibration"
            aria-pressed={buzz}
            onClick={() => vibrate(!buzz)}
          >
            <Vibrate />
          </button>
        )}
      </header>
      {s.announcement && (
        <p role="status" className="notice">
          {s.announcement}
        </p>
      )}
      {!me || !self ? (
        <Join s={s} join={join} />
      ) : (
        <>
          <div className="row">
            <b>
              <Avatar i={self.avatar} /> {self.name}
            </b>
            {s.phase !== "lobby" && s.phase !== "end" && <Timer s={s} />}
          </div>
          {s.phase === "lobby" ? (
            <section className="panel center">
              <div className="eyebrow">Im Dorf · {s.people.length} / 20</div>
              <h2>Du bist dabei!</h2>
              {s.rules.director && (
                <strong>
                  Manuelle Spielleitung aktiv. Die Spielleitung kennt Rollen und
                  Nachtaktionen.
                </strong>
              )}
              <p>
                Warte auf den Start. Halte deine Rolle vor den anderen geheim.
              </p>
            </section>
          ) : s.phase === "end" ? (
            <>
              <h2>{s.message}</h2>
              <Result s={s} />
            </>
          ) : (
            <>
              <section className="panel stack">
                <h3>{phases[s.phase]}</h3>
                <div>{s.message}</div>
                {!self.alive && (
                  <strong>Ausgeschieden · Du schaust jetzt zu.</strong>
                )}
                {s.event && <b className="gold">{s.event}</b>}
                {s.paused ? (
                  <p>Die Runde ist pausiert.</p>
                ) : (
                  role && (
                    <>
                      <button aria-pressed={show} onClick={() => reveal(!show)}>
                        {show ? <EyeOff /> : <Eye />}
                        {show
                          ? "Geheimnisse verbergen"
                          : "Geheime Karte öffnen"}
                      </button>
                      {show && (
                        <div className="role center">
                          <Portrait role={role} />
                          <small>
                            <LockKeyhole size={13} />{" "}
                            {isWolf(role)
                              ? "Rudel"
                              : role === "fool"
                                ? "Eigenes Ziel"
                                : "Dorf · Alle Wölfe ausschließen"}
                          </small>
                          <h2>{roles[role][0]}</h2>
                          <p>{roles[role][1]}</p>
                          {!!me.pack.length && (
                            <p>Dein Rudel · {me.pack.join(", ")}</p>
                          )}
                          {me.notes.map((n, i) => (
                            <p key={i} className="note">
                              {n}
                            </p>
                          ))}
                        </div>
                      )}
                      {s.phase === "cards" ? (
                        me.sent ? (
                          <p>Bereit. Warte auf die anderen.</p>
                        ) : (
                          show && (
                            <button
                              className="primary"
                              onClick={() => {
                                act({ kind: "ready", ids: [], turn: s.turn });
                                reveal(false);
                              }}
                            >
                              Rolle verstanden <Check />
                            </button>
                          )
                        )
                      ) : show || ["runoff", "vote"].includes(s.phase) ? (
                        <Actions key={s.turn} s={s} me={me} act={act} />
                      ) : (
                        <p>
                          {me.sent
                            ? "Aktion bestätigt."
                            : me.options.length
                              ? "Öffne deine Karte für deine Aktion."
                              : "Warte auf die nächste Phase."}
                        </p>
                      )}
                    </>
                  )
                )}
              </section>
              {!!s.tally.length && <p>{s.tally.join(" · ")}</p>}
            </>
          )}
        </>
      )}
    </main>
  );
}
