import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { networkInterfaces } from "node:os";
import { readFileSync, writeFileSync, renameSync, existsSync } from "node:fs";
import { join } from "node:path";
import Fastify from "fastify";
import { Server } from "socket.io";
import { Game } from "../../packages/engine";
import {
  actionSchema,
  speechSchema,
  hostSchema,
  joinSchema,
  rulesSchema,
  type Profile,
  type ClientEvents,
  type ServerEvents,
  type RecordView,
  type Ack,
  type Reply,
} from "../../packages/shared";

const secret = () => randomBytes(32).toString("hex");
const local = (ip: string) =>
  /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(ip);
const mime: Record<string, string> = {
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  png: "image/png",
  mp3: "audio/mpeg",
  woff2: "font/woff2",
  woff: "font/woff",
  svg: "image/svg+xml",
  txt: "text/plain; charset=utf-8",
};
export async function serve({
  port = 3000,
  bind = "0.0.0.0",
  web = join(__dirname, "web"),
  file = "",
} = {}) {
  const http = Fastify();
  const random = () => randomInt(0x1000000) / 0x1000000;
  const lobby = new Game(random);
  let game = lobby;
  const adminKey = secret(),
    sessions = new Map<string, string>(),
    active = new Map<string, string>();
  const addresses: string[] = [];
  let profiles: Profile[] = [],
    storageError = false;
  const config = file + ".settings.json";
  function persist(path: string, data: unknown) {
    if (!file) return;
    try {
      writeFileSync(path + ".tmp", JSON.stringify(data));
      renameSync(path + ".tmp", path);
    } catch {
      storageError = true;
    }
  }
  function settings() {
    persist(config, { rules: { ...game.rules, director: false }, profiles });
  }
  if (file && existsSync(config))
    try {
      const saved = JSON.parse(readFileSync(config, "utf8"));
      const parsed = rulesSchema.parse(saved.rules);
      game.rules = { ...parsed, director: false };
      profiles = saved.profiles
        .slice(0, 15)
        .filter(
          (p: Profile) =>
            typeof p?.name === "string" &&
            rulesSchema.safeParse(p.rules).success,
        );
    } catch {
      storageError = true;
    }
  let url = "",
    savedTurn = -1,
    history: RecordView[] = [];
  if (file)
    try {
      const log = JSON.parse(readFileSync(file, "utf8"));
      if (Array.isArray(log)) history = log.slice(0, 30);
    } catch {}
  const allowed = (host?: string, ip?: string) =>
    !!ip && local(ip) && addresses.includes("http://" + host);
  http.addHook("onRequest", async (req, res) => {
    if (!allowed(req.headers.host, req.ip)) return res.code(403).send();
    res.header(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    res.header("Referrer-Policy", "no-referrer");
  });
  http.get("/*", async (req, res) => {
    const path = req.url.split("?")[0];
    const filename = ["/", "/host", "/screen", "/leitung"].includes(path)
      ? "index.html"
      : path.slice(1);
    const type = mime[filename.split(".").pop()!];
    if (!type || !/^(assets\/)?[a-zA-Z0-9._-]+$/.test(filename))
      return res.code(404).send();
    try {
      return res.type(type).send(readFileSync(join(web, filename)));
    } catch {
      return res.code(404).send();
    }
  });
  const io = new Server<ClientEvents, ServerEvents>(http.server, {
    serveClient: false,
    maxHttpBufferSize: 8192,
    allowRequest: (req, done) =>
      done(
        null,
        allowed(req.headers.host, req.socket.remoteAddress) &&
          (!req.headers.origin ||
            req.headers.origin === "http://" + req.headers.host),
      ),
  });
  // Only the PC can mint an invitation. The reusable phone session is distinct
  // from both the single-use invitation and the loopback-only administrator.
  let invite = "",
    expires = 0,
    phoneKey = "",
    phoneId = "";
  function unpair() {
    io.sockets.sockets.get(phoneId)?.emit("revoked", "Handy getrennt.");
    invite = phoneId = phoneKey = "";
    expires = 0;
  }
  function update() {
    if (game.phase === "end" && savedTurn !== game.turn) {
      savedTurn = game.turn;
      if (game.winner !== "Abgebrochen") {
        history = [game.record(Date.now()), ...history].slice(0, 30);
        persist(file, history);
      }
    }
    io.emit("state", game.publicView(Date.now(), url));
    for (const s of io.sockets.sockets.values()) {
      if (s.data.admin)
        s.emit("admin", {
          solo: game.solo ? game.personal(game.solo) : undefined,
          addresses,
          history,
          profiles,
          storageError,
          phone: { connected: !!phoneId, paired: !!phoneKey, invite, expires },
          director: game.directorView(),
        });
      if (s.id === phoneId && game.rules.director)
        s.emit("admin", {
          addresses: [],
          history: [],
          profiles: [],
          director: game.directorView(),
        });
      if (s.data.player) s.emit("personal", game.personal(s.data.player));
    }
  }
  io.on("connection", (s) => {
    const auth = s.handshake.auth;
    s.data.admin = s.handshake.address === "127.0.0.1" && auth.key === adminKey;
    if (!s.data.admin && (auth.invite || auth.phone)) {
      if (
        game.rules.director &&
        invite &&
        auth.invite === invite &&
        expires > Date.now()
      ) {
        invite = "";
        expires = 0;
        phoneId = s.id;
        phoneKey = secret();
        s.emit("paired", phoneKey);
      } else if (game.rules.director && phoneKey && auth.phone === phoneKey) {
        io.sockets.sockets
          .get(phoneId)
          ?.emit("revoked", "In einem anderen Tab geöffnet.");
        phoneId = s.id;
      } else {
        s.emit("revoked", "Kopplung abgelaufen. Bitte am PC neu koppeln.");
      }
    }
    function revoke(id: string, msg = "Sitzung beendet.") {
      const previous = io.sockets.sockets.get(active.get(id) ?? "");
      if (previous) {
        previous.data.player = undefined;
        previous.emit("revoked", msg);
      }
      active.delete(id);
    }
    function attach(id: string) {
      revoke(id, "In einem anderen Tab geöffnet.");
      s.data.player = id;
      active.set(id, s.id);
      game.players.find((p) => p.id === id)!.online = true;
    }
    if (auth.token && !s.data.admin && phoneId !== s.id) {
      const id = sessions.get(auth.token);
      if (id) attach(id);
      else s.emit("revoked", "Die Sitzung ist abgelaufen.");
    }
    update();
    function handle(ack: Ack, fn: () => Reply) {
      if (typeof ack !== "function") return;
      if (game.tick(Date.now())) update();
      try {
        const response = fn();
        ack(response);
        update();
      } catch (e) {
        const error = e instanceof Error ? e.message : "";
        ack({ error: /^[A-Z_ÄÜÖ]+$/.test(error) ? error : "EINGABE" });
      }
    }
    s.on("join", (raw, ack) =>
      handle(ack, () => {
        if (s.data.admin || s.data.player || s.id === phoneId)
          throw Error("VERBOTEN");
        const { name, avatar } = joinSchema.parse(raw);
        const id = randomUUID(),
          token = secret();
        game.join(id, name, avatar);
        sessions.set(token, id);
        attach(id);
        return { token };
      }),
    );
    s.on("speak", (raw, ack) =>
      handle(ack, () => {
        if (!s.data.player) throw Error("VERBOTEN");
        game.speak(s.data.player, speechSchema.parse(raw), Date.now());
        return {};
      }),
    );
    s.on("act", (raw, ack) =>
      handle(ack, () => {
        if (!s.data.player) throw Error("VERBOTEN");
        game.act(s.data.player, actionSchema.parse(raw), Date.now());
        game.tick(Date.now());
        return {};
      }),
    );
    s.on("control", (raw, ack) =>
      handle(ack, () => {
        const remote = s.id === phoneId && game.rules.director;
        if (!s.data.admin && !remote) throw Error("VERBOTEN");
        const req = hostSchema.parse(raw),
          now = Date.now();
        if (
          remote &&
          ![
            "seat",
            "bots",
            "addBot",
            "speak",
            "deal",
            "play",
            "announce",
            "extend",
            "kick",
            "start",
            "pause",
            "resume",
            "next",
            "stop",
            "reset",
          ].includes(req.cmd)
        )
          throw Error("VERBOTEN");
        if ("turn" in req && req.turn !== game.turn) throw Error("ABGELAUFEN");
        if (
          game.solo &&
          !["next", "soloAct", "finishSolo", "speak", "stop", "reset"].includes(
            req.cmd,
          )
        )
          throw Error("VERBOTEN");
        switch (req.cmd) {
          case "addBot":
            game.fill(game.players.length + 1);
            break;
          case "bots":
            game.fill(req.total);
            break;
          case "solo": {
            if (
              game.phase !== "lobby" ||
              game.players.some((p) => !p.bot) ||
              phoneKey ||
              invite
            )
              throw Error("SOLO");
            const solo = new Game(random);
            solo.turn = lobby.turn;
            solo.rules = lobby.rules;
            solo.startSolo(now, req.role);
            game = solo;
            break;
          }
          case "soloAct":
            if (!game.solo) throw Error("VERBOTEN");
            game.act(game.solo, req.action, now);
            game.nextSolo(now);
            break;
          case "finishSolo":
            game.nextSolo(now, true);
            break;
          case "speak":
            if (
              game.solo !== req.id &&
              !(
                game.rules.director &&
                game.players.some((p) => p.table && p.id === req.id)
              )
            )
              throw Error("VERBOTEN");
            game.speak(req.id, req.speech, now);
            break;
          case "pairPhone":
            if (!game.rules.director) throw Error("VERBOTEN");
            unpair();
            invite = secret();
            expires = now + 120000;
            break;
          case "unpairPhone":
            unpair();
            break;
          case "clearHistory":
            if (game.phase !== "lobby") throw Error("PHASE");
            history = [];
            persist(file, history);
            break;
          case "savePreset":
          case "deletePreset": {
            if (game.phase !== "lobby") throw Error("PHASE");
            const others = profiles.filter(
              (p) => p.name.toLowerCase() !== req.name.toLowerCase(),
            );
            if (req.cmd === "savePreset") {
              if (others.length >= 15) throw Error("VORLAGEN");
              others.unshift({ name: req.name, rules: req.rules });
            }
            profiles = others;
            settings();
            break;
          }
          case "seat":
            game.join(randomUUID(), req.name, req.avatar, true);
            break;
          case "deal":
            game.start(now, req.cards);
            break;
          case "play":
            if (!game.rules.director) throw Error("VERBOTEN");
            game.act(req.id, req.action, now);
            break;
          case "announce":
            if (!game.directorView()) throw Error("VERBOTEN");
            game.announcement = req.text;
            break;
          case "extend":
            if (game.phase === "lobby" || game.phase === "end")
              throw Error("PHASE");
            if (game.paused) game.remaining += 30000;
            else game.deadline = Math.max(game.deadline, now) + 30000;
            break;
          case "address":
            if (!addresses.includes(req.url)) throw Error("EINGABE");
            url = req.url;
            break;
          case "configure":
            if (game.phase !== "lobby") throw Error("PHASE");
            if (!req.rules.director && game.players.some((p) => p.table))
              throw Error("TISCH");
            game.rules = req.rules;
            if (!game.rules.director) unpair();
            settings();
            break;
          case "kick":
            if (game.phase !== "lobby") throw Error("PHASE");
            revoke(req.id);
            game.players = game.players.filter((p) => p.id !== req.id);
            for (const [token, id] of sessions)
              if (id === req.id) sessions.delete(token);
            break;
          case "start":
            game.start(now);
            break;
          case "pause":
            game.pause(now, true);
            break;
          case "resume":
            game.pause(now, false);
            break;
          case "next":
            if (game.solo) game.nextSolo(now);
            else game.advance(now);
            break;
          case "stop":
            game.stop(now);
            break;
          case "reset":
            if (game.solo) {
              if (game.phase !== "end") throw Error("PHASE");
              lobby.turn = game.turn + 1;
              game = lobby;
            } else game.reset();
        }
        return {};
      }),
    );
    s.on("disconnect", () => {
      if (phoneId === s.id) {
        phoneId = "";
        update();
      }
      const id = s.data.player;
      if (id && active.get(id) === s.id) {
        active.delete(id);
        const player = game.players.find((p) => p.id === id)!;
        player.online = false;
        if (
          game.rules.autoPause &&
          !game.paused &&
          game.phase !== "lobby" &&
          game.phase !== "end" &&
          (player.alive || game.personal(id).options.length)
        )
          game.pause(Date.now(), true);
        update();
      }
    });
  });
  await http.listen({ port, host: bind });
  const info = http.server.address();
  if (!info || typeof info === "string") throw Error("Port fehlt");
  const base = "http://127.0.0.1:" + info.port;
  if (bind === "0.0.0.0")
    for (const nic of Object.values(networkInterfaces()).flat()) {
      if (nic && !nic.internal && nic.family === "IPv4" && local(nic.address))
        addresses.push("http://" + nic.address + ":" + info.port);
    }
  addresses.push(base, "http://localhost:" + info.port);
  url = addresses[0];
  const clock = setInterval(() => {
    if (invite && Date.now() >= expires) {
      unpair();
      update();
    }
    if (game.tick(Date.now())) update();
  }, 150);
  return {
    base,
    join: url,
    host: base + "/host#" + adminKey,
    close: async () => {
      clearInterval(clock);
      await new Promise<void>((resolve) => io.close(() => resolve()));
      await http.close();
    },
  };
}
