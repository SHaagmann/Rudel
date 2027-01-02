import { createRoot } from "react-dom/client";
import { useState, useEffect } from "react";
import { io, type Socket } from "socket.io-client";
import "@fontsource/cinzel/latin-700.css";
import "@fontsource/figtree/latin-500.css";
import "@fontsource/figtree/latin-700.css";
import "../packages/ui/style.css";
import "../packages/ui/bots.css";
import type {
  ClientEvents,
  ServerEvents,
  PublicView,
  PrivateView,
  Reply,
  AdminView,
} from "../packages/shared";
import { Host, Screen } from "./host-ui";
import { Player } from "./player-ui";
const path = location.pathname;
const remote = path === "/leitung";
let invite = remote ? location.hash.slice(1) : "";
if (invite) {
  sessionStorage.removeItem("phone");
  history.replaceState(null, "", "/leitung");
}
if (path === "/host" && location.hash) {
  sessionStorage.setItem("key", location.hash.slice(1));
  history.replaceState(null, "", "/host");
}
const auth = () =>
  remote
    ? { invite, phone: sessionStorage.getItem("phone") }
    : path === "/host"
      ? { key: sessionStorage.getItem("key") }
      : path === "/"
        ? { token: localStorage.getItem("player") }
        : {};
const socket: Socket<ServerEvents, ClientEvents> = io({
  autoConnect: false,
  auth: (cb) => cb(auth()),
});
const errors: Record<string, string> = {
  SOLO: "Die Solorunde braucht eine freie Lobby. Entferne zuerst Mitspieler und trenne eine gekoppelte Spielleitung.",
  TISCH:
    "Entferne zuerst alle Plätze ohne Handy oder bleibe in der Spielleitung.",
  KARTEN:
    "Verteile mindestens einen Wolf und jede Sonderrolle höchstens einmal. Prüfe die Spielerliste.",
  VORLAGEN: "Maximal 15 Vorlagen. Lösche zuerst eine Vorlage.",
  VERBOTEN: "Dafür fehlt dir die Berechtigung.",
  NAME_BELEGT: "Dieser Name ist schon vergeben.",
  LOBBY_ZU: "Die Lobby ist voll oder bereits geschlossen.",
  SPIELERZAHL: "Ihr braucht 5 bis 20 Personen.",
  ZU_VIELE_WÖLFE:
    "Das Rudel darf zu Beginn keine Mehrheit oder Gleichstand haben.",
  ZU_VIELE_ROLLEN:
    "Entferne Sonderrollen. Der Alpha braucht mindestens einen Dorfbewohner.",
  ABGELAUFEN: "Die Zeit ist abgelaufen oder das Spiel pausiert.",
  UNGÜLTIGE_AKTION: "Diese Aktion ist nicht mehr möglich.",
  EINGABE: "Bitte prüfe deine Eingaben.",
};
function App() {
  const [s, set] = useState<PublicView>(),
    [me, personal] = useState<PrivateView>(),
    [online, connected] = useState(false),
    [error, warn] = useState(""),
    [admin, grant] = useState<AdminView>();
  useEffect(() => {
    socket
      .on("connect", () => connected(true))
      .on("disconnect", () => {
        connected(false);
        personal(undefined);
        grant(undefined);
      });
    socket.on("state", set).on("personal", personal).on("admin", grant);
    socket.on("paired", (key) => {
      invite = "";
      sessionStorage.setItem("phone", key);
    });
    socket.on("revoked", (msg) => {
      if (remote) {
        invite = "";
        sessionStorage.removeItem("phone");
        grant(undefined);
        warn(msg);
        return;
      }
      if (msg !== "In einem anderen Tab geöffnet.")
        localStorage.removeItem("player");
      personal(undefined);
      warn(msg);
    });
    socket.connect();
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);
  useEffect(() => {
    if (error) {
      const id = setTimeout(() => warn(""), 5500);
      return () => clearTimeout(id);
    }
  }, [error]);
  const done = ({ error, token }: Reply) => {
    if (error) warn(errors[error] || "Aktion nicht möglich.");
    if (token) localStorage.setItem("player", token);
  };
  const day =
    s && ["talk", "vote", "runoff", "dawn", "verdict"].includes(s.phase);
  return (
    <div
      className={
        (day ? "day " : "") + (s?.rules.theme === "Nebelklippen" ? "coast" : "")
      }
    >
      <div className="scene" />
      <div className="mist" />
      {error && (
        <button className="error" role="alert" onClick={() => warn("")}>
          {error}
        </button>
      )}
      {!s || !online ? (
        <main>
          <h2>Verbindung wird hergestellt …</h2>
          <p>Bleib im selben WLAN und lass diese Seite geöffnet.</p>
        </main>
      ) : path === "/host" || remote ? (
        admin ? (
          <Host
            remote={remote}
            s={s}
            {...admin}
            send={(r) => socket.emit("control", r, done)}
          />
        ) : (
          <main>
            <h2>Private Steuerung</h2>
            <p>
              {remote
                ? "Wähle am PC „Manuell“ und „Handy koppeln“. Scanne den privaten QR-Code."
                : "Öffne am Host-PC den vollständigen Link aus dem Serverfenster."}
            </p>
          </main>
        )
      ) : path === "/screen" ? (
        <Screen s={s} />
      ) : (
        <Player
          s={s}
          me={me}
          speak={(speech) => socket.emit("speak", speech, done)}
          act={(r) => socket.emit("act", r, done)}
          join={(r) => socket.emit("join", r, done)}
        />
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
