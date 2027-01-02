import QRCode from "qrcode";
import { wolfCount } from "../../packages/engine/deck";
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
  Smartphone,
  Bot,
} from "lucide-react";
import { Brand, Result, Roster, Timer } from "../../packages/ui/common";
import {
  phases,
  type Command,
  type PublicView,
  type AdminView,
} from "../../packages/shared";
import { Mode, Director } from "./director";
import { Archive } from "./archive";
import { recording } from "./narration";
import { Settings } from "./settings";
import { BotSeats, SoloSetup, SoloRound } from "./bots";
import { Council } from "../../packages/ui/council";

function Lobby({
  s,
  send,
  addresses,
  remote,
}: {
  s: PublicView;
  remote?: boolean;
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
        {send ? (
          <Mode s={s} send={send} remote={remote} />
        ) : (
          s.rules.director && (
            <b className="notice">
              Manuelle Spielleitung · Rollen und Nachtaktionen sind für die
              Spielleitung sichtbar.
            </b>
          )
        )}
        {send && <BotSeats s={s} send={send} />}
        <Roster
          s={s}
          kick={send ? (id) => send({ cmd: "kick", id }) : undefined}
        />
        {send && (
          <section className="panel row">
            <div>
              <b>{s.rules.mode}</b>
              {s.people.length >= 5 && (
                <small>
                  Rudelgröße · {wolfCount(s.rules, s.people.length)}
                </small>
              )}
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
                : s.rules.director
                  ? "Zufällig austeilen"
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
        {s.announcement && (
          <p className="notice" role="status">
            {s.announcement}
          </p>
        )}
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
      {s.debate && (
        <div className="panel">
          <Council s={s} />
        </div>
      )}
      {s.phase === "end" ? <Result s={s} /> : <Roster s={s} />}
    </>
  );
}
function Sound({ s }: { s: PublicView }) {
  const [enabled, toggle] = useState(false);
  const [music] = useState(() => new Audio());
  useEffect(() => {
    const track =
      s.rules.musicTheme === "Nebelklippen" ? "/moor.mp3" : "/forest.mp3";
    if (!music.src.endsWith(track)) music.src = track;
    music.loop = true;
    music.volume = s.rules.music / 100;
    if (enabled && !s.paused && s.rules.music)
      void music.play().catch(() => toggle(false));
    else music.pause();
    return () => music.pause();
  }, [enabled, music, s.paused, s.rules.music, s.rules.musicTheme]);
  useEffect(() => {
    if (!enabled || s.paused) return;
    const synth = window.speechSynthesis;
    const cue =
      s.phase === "verdict"
        ? "storm"
        : s.phase === "watch"
          ? "wind"
          : s.phase === "dusk"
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
    let stopped = false,
      voiceTrack: HTMLAudioElement | undefined,
      objectUrl: string | undefined;
    const fallback = () => {
      if (!stopped && synth) {
        synth.addEventListener("voiceschanged", speak);
        speak();
      }
    };
    async function narrate() {
      if (!s.rules.speech || s.phase === "lobby" || s.rules.director) return;
      const file = await recording(s.phase, s.night).catch(() => undefined);
      if (stopped) return;
      const ending =
        s.winner === "Das Dorf"
          ? "village"
          : s.winner === "Das Rudel"
            ? "pack"
            : s.winner === "Der Narr"
              ? "fool"
              : undefined;
      const variant =
        s.night > 0 &&
        s.night % 2 === 0 &&
        ["talk", "dawn", "dusk", "vote", "hunt"].includes(s.phase);
      const clip =
        s.phase === "end"
          ? ending
          : s.message.startsWith("Amnestie") ||
              s.message.startsWith("Nach dem letzten Schuss")
            ? undefined
            : s.phase + (variant ? "2" : "");
      if (!file && !clip) return fallback();
      if (file) objectUrl = URL.createObjectURL(file);
      voiceTrack = new Audio(objectUrl ?? "/voice-" + clip + ".mp3");
      voiceTrack.volume = s.rules.speech / 100;
      await voiceTrack.play().catch(fallback);
    }
    void narrate();
    return () => {
      stopped = true;
      voiceTrack?.pause();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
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
function PairPhone({
  s,
  phone,
  send,
}: {
  s: PublicView;
  phone: NonNullable<AdminView["phone"]>;
  send: (r: Command) => void;
}) {
  const [image, setImage] = useState("");
  const link = phone.invite ? s.join + "/leitung#" + phone.invite : "";
  useEffect(() => {
    let active = true;
    setImage("");
    if (link)
      void QRCode.toDataURL(link, { width: 360, margin: 3 }).then((src) => {
        if (active) setImage(src);
      });
    return () => {
      active = false;
    };
  }, [link]);
  const local = /^http:\/\/(127\.|localhost)/.test(s.join);
  return (
    <section className="pairPhone">
      <div className="row">
        <b>
          <Smartphone size={17} />{" "}
          {phone.paired
            ? phone.connected
              ? "Handy verbunden"
              : "Handy offline · Kopplung aktiv"
            : "Spielleitung am Handy"}
        </b>
        {phone.paired || link ? (
          <button onClick={() => send({ cmd: "unpairPhone" })}>
            {phone.paired ? "Handy trennen" : "Kopplung abbrechen"}
          </button>
        ) : (
          <button onClick={() => send({ cmd: "pairPhone" })}>
            Handy koppeln
          </button>
        )}
      </div>
      {link && (
        <div className="qr center">
          <p>
            Privater QR-Code · Nur die Spielleitung darf ihn scannen. Einmal
            gültig für zwei Minuten. Nutze ein vertrauenswürdiges WLAN.
          </p>
          {local && (
            <strong>
              Nur am PC erreichbar. Wähle unter Netzwerk &amp; Hilfe deine
              WLAN-Adresse.
            </strong>
          )}
          {image && (
            <img src={image} alt="Privater QR-Code für die Spielleitung" />
          )}
        </div>
      )}
    </section>
  );
}
export function Host({
  s,
  solo,
  phone,
  remote,
  addresses,
  history,
  profiles,
  director,
  storageError,
  send,
}: {
  s: PublicView;
  remote?: boolean;
  send: (r: Command) => void;
} & AdminView) {
  const [menu, home] = useState(
      !remote && s.phase === "lobby" && s.people.length === 0,
    ),
    [setup, chooseSolo] = useState(false),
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
    <main className={remote ? "phoneHost" : undefined}>
      <header>
        <Brand />
        <div className="row">
          <span className="status">
            <i className="dot" /> {remote ? "Spielleitung" : "Server online"}
          </span>
          {solo ? <Sound s={s} /> : !remote && (!menu || !lobby) && display}
        </div>
      </header>
      {phone && s.rules.director && (!menu || !lobby) && (
        <PairPhone s={s} phone={phone} send={send} />
      )}
      {storageError && (
        <p className="notice">
          Lokale Daten konnten nicht gelesen oder gespeichert werden.
        </p>
      )}
      {solo ? (
        <SoloRound
          s={s}
          send={send}
          me={solo}
          back={() => {
            home(true);
            chooseSolo(false);
            control("reset");
          }}
        />
      ) : menu && lobby && setup ? (
        <SoloSetup
          s={s}
          send={send}
          back={() => chooseSolo(false)}
          paired={!!(phone?.paired || phone?.invite)}
        />
      ) : menu && lobby ? (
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
              1–20 Personen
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
            <button onClick={() => chooseSolo(true)}>
              <Bot /> Alleine spielen
            </button>
            <button onClick={() => open(true)}>
              <Settings2 /> Spielregeln
            </button>
            <button className="plain" onClick={() => archive(!log)}>
              <BookOpen /> Chronik ({history.length})
            </button>
          </div>
          {log && (
            <Archive
              history={history}
              close={() => archive(false)}
              clear={() => send({ cmd: "clearHistory" })}
            />
          )}
        </section>
      ) : lobby ? (
        <>
          <div className="eyebrow">
            Private Steuerung · {import.meta.env.VITE_RUDEL_VERSION}
          </div>
          <div className="row">
            <h1>Lobby</h1>
            {!remote && (
              <button onClick={() => open(true)}>
                <Settings2 /> Spielregeln
              </button>
            )}
          </div>
          <Lobby
            s={s}
            addresses={remote ? undefined : addresses}
            send={send}
            remote={remote}
          />
          <footer>
            {!remote && (
              <button className="plain" onClick={() => home(true)}>
                Zum Hauptmenü
              </button>
            )}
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
                <button onClick={() => send({ cmd: "extend", turn: s.turn })}>
                  +30 Sekunden
                </button>
                {!s.rules.director && (
                  <button
                    className="primary"
                    disabled={s.paused}
                    onClick={() => control("next")}
                  >
                    <SkipForward /> Nächste Phase
                  </button>
                )}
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
          {director ? (
            <Director view={director} s={s} send={send} />
          ) : (
            <Stage s={s} />
          )}
        </>
      )}
      {settings && lobby && (
        <Settings
          rules={s.rules}
          profiles={profiles}
          send={send}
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
