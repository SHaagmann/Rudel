import { useEffect, useState } from "react";
import { Check, Skull, X, WifiOff, Sparkles } from "lucide-react";
import { avatars, roles, type Role, type PublicView } from "../shared";
export function Avatar({ i }: { i: number }) {
  return (
    <span
      className="avatar"
      title={avatars[i]}
      style={{
        backgroundPosition:
          ((i % 4) * 100) / 3 + "% " + (Math.floor(i / 4) * 100) / 3 + "%",
      }}
    />
  );
}
export function Portrait({ role }: { role: Role }) {
  const i = Object.keys(roles).indexOf(role);
  return (
    <div
      className="portrait"
      style={{
        ...(i >= 9
          ? {
              backgroundImage: "url(/legends.png)",
              backgroundSize: "300% 100%",
            }
          : {}),
        backgroundPosition:
          (i % 3) * 50 + "% " + (i >= 9 ? 0 : Math.floor(i / 3) * 50) + "%",
      }}
    />
  );
}
export function Brand() {
  return (
    <div className="brand">
      <svg
        viewBox="0 0 42 44"
        width="36"
        height="38"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          d="M2 2l12 8 7-2 7 2 12-8-3 17 4 7-9-2-11 18L10 24l-9 2 4-7zm6 6 3 10 7 5-2-6zm26 0-3 10-7 5 2-6zM17 31l4 6 4-6-4-1z"
        />
      </svg>
      RUDEL
    </div>
  );
}
export function Timer({ s }: { s: PublicView }) {
  const [left, set] = useState(s.left);
  useEffect(() => {
    set(s.left);
    if (s.paused) return;
    const end = Date.now() + s.left;
    const id = setInterval(() => set(Math.max(0, end - Date.now())), 200);
    return () => clearInterval(id);
  }, [s]);
  const sec = Math.ceil(left / 1000);
  return (
    <div className={"timer" + (sec < 6 ? " late" : "")}>
      {s.paused
        ? "Pause"
        : sec === 0 && s.rules.director
          ? "Freie Zeit"
          : sec === 0 && s.rules.manual
            ? "Warte auf Freigabe"
            : Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0")}
    </div>
  );
}
export function Roster({
  s,
  kick,
}: {
  s: PublicView;
  kick?: (id: string) => void;
}) {
  return (
    <section className="panel roster">
      <div className="row">
        <h3>{s.phase === "lobby" ? "Im Dorf" : "Dorfgemeinschaft"}</h3>
        <b className="gold">
          {s.phase === "lobby"
            ? s.people.length + " / 20"
            : s.people.filter((p) => p.alive).length + " am Leben"}
        </b>
      </div>
      {!s.people.length && (
        <p>Noch ist es still. Scannt den QR-Code mit euren Handys.</p>
      )}
      <div className="grid">
        {s.people.map((p, i) => (
          <div
            className={"person" + (!p.alive ? " dead" : "")}
            key={p.id}
            style={{ animationDelay: i * 40 + "ms" }}
          >
            {p.role ? <Portrait role={p.role} /> : <Avatar i={p.avatar} />}
            <div className="grow">
              {p.name}
              {p.bot && <small className="gold">Bot</small>}
              {p.table && <small>Am Tisch</small>}
              {p.role && <small>{roles[p.role][0]}</small>}
              {!p.online && (
                <small>
                  <WifiOff size={12} /> Offline
                </small>
              )}
            </div>
            {!p.alive ? (
              <Skull size={19} />
            ) : p.ready ? (
              <Check color="#83d8bc" />
            ) : p.online ? (
              <i className="dot" />
            ) : null}
            {kick && (
              <button
                className="icon"
                aria-label={p.name + " entfernen"}
                onClick={() => kick(p.id)}
              >
                <X size={18} />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
export function Result({ s }: { s: PublicView }) {
  return (
    <>
      <Roster s={s} />
      {s.mvp && (
        <section className="panel mvp">
          <div className="eyebrow">MVP der Runde</div>
          <h2>{s.mvp}</h2>
        </section>
      )}
      <section className="panel">
        <h3>
          <Sparkles size={20} /> Auszeichnungen
        </h3>
        {s.awards.map((a) => (
          <p key={a}>{a}</p>
        ))}
        <h3>Chronik</h3>
        {s.history.map((a, i) => (
          <p key={i}>{a}</p>
        ))}
      </section>
    </>
  );
}
