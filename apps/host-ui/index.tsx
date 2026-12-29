import QRCode from "qrcode";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  Monitor,
  Settings2,
  Pause,
  Play,
  SkipForward,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Wifi,
  BookOpen,
  Users,
  Clock,
  Radio,
} from "lucide-react";
import { Brand, Result, Roster, Timer } from "../../packages/ui/common";
import {
  phases,
  type Command,
  type PublicView,
  type RecordView,
} from "../../packages/shared";
import { Settings } from "./settings";

function Lobby({
  s,
  send,
  addresses,
}: {
  s: PublicView;
  send?: (r: Command) => void;
  addresses?: string[];
}) {
  const [qr, set] = useState("");
  useEffect(() => {
    let current = true;
    QRCode.toDataURL(s.join, {
      margin: 2,
      width: 420,
      color: { dark: "#08151d", light: "#fff6df" },
    }).then((data) => {
      if (current) set(data);
    });
    return () => {
      current = false;
    };
  }, [s.join]);
  return (
    <div className="lobby">
      <section className="panel stack qr">
        <h3>Mitspielen</h3>
        {qr && <img src={qr} alt="QR-Code zum Beitritt" />}
        <div>Im selben WLAN scannen oder im Browser öffnen</div>
        <strong className="gold">{s.join}</strong>
        {send && addresses && (
          <details>
            <summary>Netzwerk & Hilfe</summary>
            <select
              aria-label="Lokale Adresse"
              value={s.join}
              onChange={(e) => send({ cmd: "address", url: e.target.value })}
            >
              {addresses.map((url) => (
                <option key={url}>{url}</option>
              ))}
            </select>
            <p>
              Wähle die IPv4-Adresse deines WLANs. Erlaube Rudel in der
              Windows-Firewall nur im privaten Netz. Vermeide Gastnetze mit
              Geräteisolation.
            </p>
          </details>
        )}
        {/^http:\/\/(127\.|localhost)/.test(s.join) && (
          <strong>Nur am PC erreichbar. Prüfe dein WLAN.</strong>
        )}
      </section>
      <div className="stack">
        <Roster
          s={s}
          kick={send ? (id) => send({ cmd: "kick", id }) : undefined}
        />
        {send && (
          <section className="panel row">
            <div>
              <b>{s.rules.mode}</b>
              <small>
                {s.rules.discussion} s Diskussion · {s.rules.vote} s Wahl
              </small>
            </div>
            <button
              className="primary"
              disabled={s.people.length < 5}
              onClick={() => send({ cmd: "start", turn: s.turn })}
            >
              {s.people.length < 5
                ? "Noch " + (5 - s.people.length) + " bis zum Start"
                : "Runde starten"}{" "}
              <Play size={18} />
            </button>
          </section>
        )}
      </div>
    </div>
  );
}
const descriptions = {
  Blutmond: "Schutz hält das Rudel heute nicht auf.",
  "Letzte Worte": "Ausgeschiedene dürfen noch einmal sprechen.",
  Amnestie: "Heute entfällt die Wahl.",
  "Stummes Dorf": "Heute entfällt die Diskussion.",
  "Geheime Wahl": "Einzelstimmen bleiben geheim.",
};
function Stage({ s }: { s: PublicView }) {
  return (
    <>
      <section className="stage" key={s.turn}>
        <div className="eyebrow">
          {s.phase === "end"
            ? "Die Auflösung"
            : s.night
              ? "Runde " + s.night
              : "Spielbeginn"}
        </div>
        <h1>{s.phase === "end" ? s.message : phases[s.phase]}</h1>
        {s.phase !== "end" && <Timer s={s} />}
        {s.event && (
          <div className="gold">
            {s.event} · {descriptions[s.event]}
          </div>
        )}
        {s.phase !== "end" &&
          (s.rules.captions ||
            ["dawn", "verdict", "runoff"].includes(s.phase)) && (
            <p aria-live="polite">{s.message}</p>
          )}
        {!!s.tally.length && (
          <div className="tally">
            {s.tally.map((v, i) => (
              <b key={i} style={{ animationDelay: i * 100 + "ms" }}>
                {v}
              </b>
            ))}
          </div>
        )}
      </section>
      {s.phase === "end" ? <Result s={s} /> : <Roster s={s} />}
    </>
  );
}
function Sound({ s }: { s: PublicView }) {
  const [enabled, toggle] = useState(false);
  const [music] = useState(() => new Audio("/forest.mp3"));
  useEffect(() => {
    music.loop = true;
    music.volume = s.rules.music / 100;
    if (enabled && !s.paused && s.rules.music)
      void music.play().catch(() => toggle(false));
    else music.pause();
    return () => music.pause();
  }, [enabled, music, s.paused, s.rules.music]);
  useEffect(() => {
    if (!enabled || s.paused) return;
    const synth = window.speechSynthesis;
    const cue =
      s.phase === "dusk"
        ? "howl"
        : s.phase === "dawn" || s.phase === "end"
          ? "bell"
          : "";
    const fx = cue ? new Audio("/" + cue + ".mp3") : undefined;
    if (fx && s.rules.fx) {
      fx.volume = s.rules.fx / 100;
      void fx.play().catch(() => {});
    }
    function speak() {
      const voice = synth
        .getVoices()
        .find((v) => v.localService && v.lang.toLowerCase().startsWith("de"));
      if (voice) {
        synth.removeEventListener("voiceschanged", speak);
        const line = new SpeechSynthesisUtterance(
          s.message.replaceAll("·", ","),
        );
        line.voice = voice;
        line.lang = voice.lang;
        line.volume = s.rules.speech / 100;
        line.rate = 0.95;
        synth.speak(line);
      }
    }
    if (synth && s.rules.speech && s.phase !== "lobby") {
      synth.addEventListener("voiceschanged", speak);
      speak();
    }
    return () => {
      synth?.removeEventListener("voiceschanged", speak);
      synth?.cancel();
      fx?.pause();
    };
  }, [s.turn, s.paused, enabled]);
  return (
    <button
      onClick={() => {
        window.speechSynthesis?.getVoices();
        toggle(!enabled);
      }}
    >
      {enabled ? <Volume2 /> : <VolumeX />}
      {enabled ? "Ton an" : "Ton aktivieren"}
    </button>
  );
}
export function Screen({ s }: { s: PublicView }) {
  return (
    <main className="screen">
      <header>
        <Brand />
        <div className="row">
          <Sound s={s} />
          <button
            className="icon"
            title="Vollbild"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <Maximize2 />
          </button>
        </div>
      </header>
      {s.phase === "lobby" ? (
        <>
          <div className="eyebrow">Lobby · {s.rules.mode}</div>
          <h1>Der Dorfplatz</h1>
          <Lobby s={s} />
        </>
      ) : (
        <Stage s={s} />
      )}
    </main>
  );
}
export function Host({
  s,
  addresses,
  history,
  send,
}: {
  s: PublicView;
  addresses: string[];
  history: RecordView[];
  send: (r: Command) => void;
}) {
  const [menu, home] = useState(s.phase === "lobby" && s.people.length === 0),
    [settings, open] = useState(false),
    [log, archive] = useState(false),
    [ending, confirm] = useState(false);
  const lobby = s.phase === "lobby",
    end = s.phase === "end";
  const control = (cmd: "pause" | "resume" | "next" | "reset" | "stop") =>
    send({ cmd, turn: s.turn });
  const display = (
    <button onClick={() => window.open("/screen", "_blank", "noopener")}>
      <Monitor size={19} /> Dorfplatz öffnen
    </button>
  );
  return (
    <main>
      <header>
        <Brand />
        <div className="row">
          <span className="status">
            <i className="dot" /> Server online
          </span>
          {(!menu || !lobby) && display}
        </div>
      </header>
      {menu && lobby ? (
        <section className="intro">
          <div className="eyebrow">
            <span /> Werwolf für zu Hause
          </div>
          <h1>Rudel</h1>
          <p>
            Ein Dorf. Ein verborgenes Rudel.
            <br />
            Wem vertraust du, wenn die Nacht anbricht?
          </p>
          <div className="meta">
            <span>
              <Users />
              5–20 Personen
            </span>
            <span>
              <Clock />
              20–60 Min.
            </span>
            <span>
              <Wifi />
              Lokales WLAN
            </span>
          </div>
          <div className="stack">
            <button className="primary" onClick={() => home(false)}>
              Lobby öffnen <ChevronRight />
            </button>
            <button onClick={() => open(true)}>
              <Settings2 /> Spielregeln
            </button>
            <button className="plain" onClick={() => archive(!log)}>
              <BookOpen /> Chronik ({history.length})
            </button>
          </div>
          {log && (
            <section className="panel">
              {!history.length
                ? "Noch keine abgeschlossenen Runden."
                : history.map((h, i) => (
                    <details key={i}>
                      <summary>
                        {new Date(h.date).toLocaleDateString("de-DE")} ·{" "}
                        {h.winner} · {h.players} Personen
                      </summary>
                      <p>{h.nights} Nächte</p>
                      {h.awards.map((a) => (
                        <p key={a}>{a}</p>
                      ))}
                    </details>
                  ))}
            </section>
          )}
        </section>
      ) : lobby ? (
        <>
          <div className="eyebrow">Private Steuerung</div>
          <div className="row">
            <h1>Lobby</h1>
            <button onClick={() => open(true)}>
              <Settings2 /> Spielregeln
            </button>
          </div>
          <Lobby s={s} addresses={addresses} send={send} />
          <footer>
            <button className="plain" onClick={() => home(true)}>
              Zum Hauptmenü
            </button>
            <span>
              <Radio size={16} /> Ton auf dem Dorfplatz aktivieren
            </span>
          </footer>
        </>
      ) : (
        <>
          <nav className="panel row">
            {end ? (
              <button className="primary" onClick={() => control("reset")}>
                <RotateCcw /> Revanche in der Lobby
              </button>
            ) : (
              <>
                <button onClick={() => control(s.paused ? "resume" : "pause")}>
                  {s.paused ? <Play /> : <Pause />}
                  {s.paused ? "Fortsetzen" : "Pause"}
                </button>
                <button
                  className="primary"
                  disabled={s.paused}
                  onClick={() => control("next")}
                >
                  <SkipForward /> Nächste Phase
                </button>
                {ending ? (
                  <>
                    <button
                      onClick={() => {
                        control("stop");
                        confirm(false);
                      }}
                    >
                      Ja, beenden
                    </button>
                    <button onClick={() => confirm(false)}>Abbrechen</button>
                  </>
                ) : (
                  <button className="plain" onClick={() => confirm(true)}>
                    Runde beenden
                  </button>
                )}
              </>
            )}
          </nav>
          <Stage s={s} />
        </>
      )}
      {settings && lobby && (
        <Settings
          rules={s.rules}
          close={() => open(false)}
          save={(rules) => {
            send({ cmd: "configure", rules });
            open(false);
          }}
        />
      )}
    </main>
  );
}
