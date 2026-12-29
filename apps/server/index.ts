import { randomBytes, randomInt, randomUUID } from "node:crypto";
import { networkInterfaces } from "node:os";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import Fastify from "fastify";
import { Server } from "socket.io";
import { Game } from "../../packages/engine";
import {
  actionSchema,
  hostSchema,
  joinSchema,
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
  const game = new Game(() => randomInt(0x1000000) / 0x1000000);
  const adminKey = secret(),
    sessions = new Map<string, string>(),
    active = new Map<string, string>();
  const addresses: string[] = [];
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
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    res.header("Referrer-Policy", "no-referrer");
  });
  http.get("/*", async (req, res) => {
    const path = req.url.split("?")[0];
    const filename = ["/", "/host", "/screen"].includes(path)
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
  function update() {
    if (game.phase === "end" && savedTurn !== game.turn) {
      savedTurn = game.turn;
      if (game.winner !== "Abgebrochen") {
        history = [
          {
            date: new Date().toISOString(),
            winner: game.winner!,
            nights: game.night,
            players: game.players.length,
            awards: game.awards,
          },
          ...history,
        ].slice(0, 30);
        if (file)
          try {
            writeFileSync(file, JSON.stringify(history));
          } catch {
            console.warn("Spielhistorie konnte nicht gespeichert werden.");
          }
      }
    }
    io.emit("state", game.publicView(Date.now(), url));
    for (const s of io.sockets.sockets.values()) {
      if (s.data.admin) s.emit("admin", { addresses, history });
      if (s.data.player) s.emit("personal", game.personal(s.data.player));
    }
  }
  io.on("connection", (s) => {
    const auth = s.handshake.auth;
    s.data.admin = s.handshake.address === "127.0.0.1" && auth.key === adminKey;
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
    if (auth.token) {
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
        if (s.data.admin || s.data.player) throw Error("VERBOTEN");
        const { name, avatar } = joinSchema.parse(raw);
        const id = randomUUID(),
          token = secret();
        game.join(id, name, avatar);
        sessions.set(token, id);
        attach(id);
        return { token };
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
        if (!s.data.admin) throw Error("VERBOTEN");
        const req = hostSchema.parse(raw),
          now = Date.now();
        if ("turn" in req && req.turn !== game.turn) throw Error("ABGELAUFEN");
        switch (req.cmd) {
          case "address":
            if (!addresses.includes(req.url)) throw Error("EINGABE");
            url = req.url;
            break;
          case "configure":
            if (game.phase !== "lobby") throw Error("PHASE");
            game.rules = req.rules;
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
            game.advance(now);
            break;
          case "stop":
            game.stop(now);
            break;
          case "reset":
            game.reset();
        }
        return {};
      }),
    );
    s.on("disconnect", () => {
      const id = s.data.player;
      if (id && active.get(id) === s.id) {
        active.delete(id);
        game.players.find((p) => p.id === id)!.online = false;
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
