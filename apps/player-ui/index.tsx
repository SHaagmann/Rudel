import { useEffect, useState, useRef } from "react";
import { Council } from "../../packages/ui/council";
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
  type Speech,
  type PrivateView,
  type PublicView,
} from "../../packages/shared";
type Props = {
  s: PublicView;
  me?: PrivateView;
  join: (r: { name: string; avatar: number }) => void;
  act: (a: Action) => void;
  speak: (speech: Speech) => void;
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
              {p.bot && <small>Bot</small>}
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
function AlertControl({ pending, lobby }: { pending: string; lobby: boolean }) {
  const supported = typeof navigator.vibrate === "function";
  const [enabled, setEnabled] = useState(
    () => localStorage.getItem("rudel-vibration") !== "off",
  );
  const [blocked, setBlocked] = useState(false);
  const last = useRef("");
  function pulse() {
    let ok = false;
    try {
      ok = navigator.vibrate([230, 110, 300]);
    } catch {}
    setBlocked(!ok);
    if (ok && pending) last.current = pending;
  }
  useEffect(() => {
    if (!supported || !enabled || !pending) return;
    const alert = () => {
      if (document.visibilityState === "visible" && last.current !== pending)
        pulse();
    };
    alert();
    document.addEventListener("visibilitychange", alert);
    document.addEventListener("click", alert);
    return () => {
      document.removeEventListener("visibilitychange", alert);
      document.removeEventListener("click", alert);
      try {
        navigator.vibrate(0);
      } catch {}
    };
  }, [pending, supported, enabled]);
  return (
    <div className="alertControl">
      {supported ? (
        <>
          <button
            aria-pressed={enabled}
            onClick={(event) => {
              event.stopPropagation();
              localStorage.setItem("rudel-vibration", enabled ? "off" : "on");
              setEnabled(!enabled);
              if (!enabled) pulse();
              else {
                setBlocked(false);
                try {
                  navigator.vibrate(0);
                } catch {}
              }
            }}
          >
            <Vibrate size={17} /> Vibration {enabled ? "an" : "aus"}
          </button>
          {enabled && (lobby || blocked) && (
            <button onClick={pulse}>Testen</button>
          )}
          {blocked && (
            <small>
              Vibration blockiert. Tippe auf „Testen“ oder prüfe die
              Geräteeinstellungen.
            </small>
          )}
        </>
      ) : (
        lobby && (
          <small>
            Dein Browser unterstützt keine Vibration. Achte auf „Du bist dran“.
          </small>
        )
      )}
    </div>
  );
}
export function Player({ s, me, join, act, speak }: Props) {
  const [show, reveal] = useState(false);
  const self = s.people.find((p) => p.id === me?.id);
  const pending =
    me && me.turn === s.turn && me.options.length && !s.paused
      ? me.id + "-" + s.turn
      : "";
  useEffect(() => {
    reveal(false);
  }, [s.turn, me?.id]);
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
        <AlertControl pending={pending} lobby={s.phase === "lobby"} />
      </header>
      {pending && (
        <div role="status" className="yourTurn" key={pending}>
          Du bist dran
        </div>
      )}
      {s.announcement && (
        <p role="status" className="notice">
          {s.announcement}
        </p>
      )}
      {me && me.turn !== s.turn ? null : !me || !self ? (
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
                <Council key={s.turn} s={s} id={self.id} speak={speak} />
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
