import { it, expect, afterEach, beforeEach } from "vitest";
import { io, type Socket } from "socket.io-client";
import { serve } from "../apps/server";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as pathJoin } from "node:path";
import {
  preset,
  type PublicView,
  type PrivateView,
  type Reply,
  type Ack,
  type ServerEvents,
  type AdminView,
  type Command,
  type ClientEvents,
} from "../packages/shared";

let server: Awaited<ReturnType<typeof serve>>;
const clients: Socket[] = [];
beforeEach(async () => {
  server = await serve({ port: 0, bind: "127.0.0.1", web: "dist/web" });
});
afterEach(async () => {
  for (const socket of clients.splice(0)) socket.disconnect();
  await server.close();
});
async function connect(auth = {}) {
  const socket: Socket<ServerEvents, ClientEvents> = io(server.base, {
    auth,
    transports: ["websocket"],
    forceNew: true,
    reconnection: false,
  });
  clients.push(socket);
  const state = {
    socket,
    s: undefined as unknown as PublicView,
    personal: undefined as PrivateView | undefined,
    admin: false,
    panel: undefined as AdminView | undefined,
    revoked: false,
    phoneKey: "",
  };
  socket.on("paired", (key) => (state.phoneKey = key));
  socket.on("state", (s) => (state.s = s));
  socket.on("personal", (p) => (state.personal = p));
  socket.on("admin", (view) => {
    state.panel = view;
    state.admin = true;
  });
  socket.on("revoked", () => (state.revoked = true));
  await new Promise<void>((ok, fail) => {
    socket.once("state", () => ok());
    socket.once("connect_error", fail);
  });
  return state;
}
function call(fn: (ack: Ack) => void) {
  return new Promise<Reply>(fn);
}
const join = async (name: string) => {
  const c = await connect();
  const { token } = await call((done) =>
    c.socket.emit("join", { name, avatar: 1 }, done),
  );
  expect(token).toHaveLength(64);
  return { ...c, token, c };
};
it("koppelt nur ein Handy einmalig und widerruft auch dessen Sitzung", async () => {
  const { host, screen, players } = await group();
  const control = (c: typeof host, r: Command) =>
    call((done) => c.socket.emit("control", r, done));
  expect(await control(host, { cmd: "pairPhone" })).toEqual({
    error: "VERBOTEN",
  });
  await control(host, {
    cmd: "configure",
    rules: { ...preset(), director: true },
  });
  expect(await control(screen, { cmd: "pairPhone" })).toEqual({
    error: "VERBOTEN",
  });
  await control(host, { cmd: "pairPhone" });
  await expect.poll(() => host.panel?.phone?.invite).toHaveLength(64);
  const invite = host.panel!.phone!.invite!;
  expect(JSON.stringify(players[0].c.s)).not.toContain(invite);
  const phone = await connect({ invite });
  await expect.poll(() => phone.admin).toBe(true);
  expect(phone.panel?.phone).toBeUndefined();
  expect(phone.phoneKey).toHaveLength(64);
  expect((await connect({ invite })).revoked).toBe(true);
  for (const cmd of ["pairPhone", "clearHistory", "unpairPhone"] as const)
    expect(await control(phone, { cmd })).toEqual({ error: "VERBOTEN" });
  phone.socket.disconnect();
  const session = await connect({ phone: phone.phoneKey });
  expect(await control(session, { cmd: "start", turn: 0 })).toEqual({});
  await expect.poll(() => session.panel?.director?.members.length).toBe(5);
  await control(host, { cmd: "unpairPhone" });
  await expect.poll(() => session.revoked).toBe(true);
  expect(await control(session, { cmd: "next", turn: host.s.turn })).toEqual({
    error: "VERBOTEN",
  });
  expect((await connect({ phone: phone.phoneKey })).revoked).toBe(true);
});
it("hält die Solo-Karte privat, schützt die Lobby und stellt die Einstellungen wieder her", async () => {
  const host = await connect({ key: server.host.split("#")[1] });
  const screen = await connect();
  const control = (c: typeof host, r: Command) =>
    call((done) => c.socket.emit("control", r, done));
  const rules = { ...preset(), discussion: 187 };
  await control(host, { cmd: "configure", rules });
  await control(host, { cmd: "bots", total: 5 });
  expect(await control(screen, { cmd: "bots", total: 0 })).toEqual({
    error: "VERBOTEN",
  });
  expect(await control(host, { cmd: "solo", turn: 0, role: "seer" })).toEqual(
    {},
  );
  await expect.poll(() => host.panel?.solo?.role).toBe("seer");
  await expect.poll(() => screen.s.phase).toBe("cards");
  expect(screen.panel).toBeUndefined();
  expect(screen.s.people.some((p) => p.role)).toBe(false);
  expect(
    await control(host, { cmd: "next", turn: host.s.turn }),
  ).toHaveProperty("error");
  const action = { kind: "ready" as const, turn: host.s.turn, ids: [] };
  expect(await control(screen, { cmd: "soloAct", action })).toEqual({
    error: "VERBOTEN",
  });
  await control(host, { cmd: "soloAct", action });
  await expect.poll(() => host.s.phase).toBe("watch");
  await control(host, { cmd: "stop", turn: host.s.turn });
  await expect.poll(() => host.s.phase).toBe("end");
  await control(host, { cmd: "reset", turn: host.s.turn });
  await expect.poll(() => host.s.phase).toBe("lobby");
  expect(host.s.rules).toEqual(rules);
  expect(host.s.people).toHaveLength(5);
  expect(host.panel?.solo).toBeUndefined();
  const player = await join("Gast");
  expect(await control(host, { cmd: "solo", turn: host.s.turn })).toEqual({
    error: "SOLO",
  });
  expect(
    await call((done) =>
      player.socket.emit(
        "speak",
        { turn: host.s.turn, target: "bot-1", kind: "vision" },
        done,
      ),
    ),
  ).toHaveProperty("error");
});
async function group() {
  const host = await connect({ key: server.host.split("#")[1] });
  const screen = await connect({ key: "falsch" });
  const players = await Promise.all(
    ["Ada", "Ben", "Carla", "Dirk", "Emil"].map(join),
  );
  await expect.poll(() => host.s.people.length).toBe(5);
  return { host, screen, players };
}
it("trennt Host, öffentliche Anzeige und persönliche Rollen auch bei Reconnect", async () => {
  const { host, screen, players } = await group();
  expect(host.admin).toBe(true);
  expect(screen.admin).toBe(false);
  for (const client of [screen, players[0].c]) {
    expect(
      await call((done) =>
        client.socket.emit("control", { cmd: "start", turn: 0 }, done),
      ),
    ).toEqual({ error: "VERBOTEN" });
  }
  expect(
    await call((done) =>
      host.socket.emit("control", { cmd: "start", turn: 0 }, done),
    ),
  ).toEqual({});
  await expect
    .poll(() => players.filter((p) => p.c.personal?.role).length)
    .toBe(5);
  const views = players.map((p) => p.c.personal!);
  expect(views.filter((p) => p.role === "wolf")).toHaveLength(1);
  for (const client of [host, screen]) {
    expect(client.personal).toBeUndefined();
    expect(client.s.people.every((p) => !("role" in p))).toBe(true);
    expect(JSON.stringify(client.s)).not.toContain(players[0].token);
  }
  expect(
    await call((done) =>
      screen.socket.emit("act", { turn: 1, kind: "ready", ids: [] }, done),
    ),
  ).toEqual({ error: "VERBOTEN" });
  const old = players[0];
  old.socket.disconnect();
  await expect
    .poll(() => host.s.people.find((p) => p.id === views[0].id)?.online)
    .toBe(false);
  const next = await connect({ token: old.token });
  await expect.poll(() => next.personal).toEqual(views[0]);
  expect(next.admin).toBe(false);
  const replacement = await connect({ token: old.token });
  await expect.poll(() => next.revoked).toBe(true);
  expect(
    await call((done) =>
      next.socket.emit("act", { turn: 1, kind: "ready", ids: [] }, done),
    ),
  ).toEqual({ error: "VERBOTEN" });
  expect(
    await call((done) =>
      replacement.socket.emit("act", { turn: 1, kind: "ready", ids: [] }, done),
    ),
  ).toEqual({});
  expect(
    await call((done) =>
      replacement.socket.emit("act", { turn: 1, kind: "ready", ids: [] }, done),
    ),
  ).toEqual({ error: "UNGÜLTIGE_AKTION" });
});
it("prüft Eingaben, Lobbygrenzen, ungültige Sitzung und Entfernen", async () => {
  const { host, screen, players } = await group();
  expect(
    await call((done) =>
      screen.socket.emit("join", { name: " ada ", avatar: 0 }, done),
    ),
  ).toEqual({ error: "NAME_BELEGT" });
  expect(
    await call((done) =>
      screen.socket.emit("join", { name: "<svg>", avatar: 0 }, done),
    ),
  ).toEqual({ error: "EINGABE" });
  expect(
    await call((done) =>
      host.socket.emit(
        "control",
        { cmd: "configure", rules: { ...preset(), night: -1 } },
        done,
      ),
    ),
  ).toEqual({ error: "EINGABE" });
  const id = players[0].c.personal!.id;
  expect(
    await call((done) =>
      host.socket.emit("control", { cmd: "kick", id }, done),
    ),
  ).toEqual({});
  const stale = await connect({ token: players[0].token });
  await expect.poll(() => stale.revoked).toBe(true);
  expect(stale.personal).toBeUndefined();
  expect(host.s.people.length).toBe(4);
  expect(
    await call((done) =>
      host.socket.emit("control", { cmd: "start", turn: 0 }, done),
    ),
  ).toEqual({ error: "SPIELERZAHL" });
});
it("liefert keine Serverdateien und akzeptiert keine fremde Origin", async () => {
  expect((await fetch(server.base + "/server.cjs")).status).toBe(404);
  expect(
    (
      await fetch(server.base + "/socket.io/?transport=polling&EIO=4", {
        headers: { Origin: "https://example.org" },
      })
    ).status,
  ).toBe(403);
});
it("liefert die Spielleitung nur dem authentifizierten PC und pausiert bei Verlust", async () => {
  const { host, screen, players } = await group();
  const control = (req: Command) =>
    call((done) => host.socket.emit("control", req, done));
  const rules = { ...preset(), director: true, autoPause: true };
  await control({ cmd: "configure", rules });
  await control({ cmd: "start", turn: 0 });
  await expect.poll(() => host.panel?.director?.members.length).toBe(5);
  expect(screen.panel).toBeUndefined();
  expect(players.every((p) => p.c.panel === undefined)).toBe(true);
  const id = host.s.people[0].id,
    action = { turn: host.s.turn, kind: "ready" as const, ids: [] };
  expect(
    await call((done) =>
      screen.socket.emit("control", { cmd: "play", id, action }, done),
    ),
  ).toEqual({ error: "VERBOTEN" });
  expect(await control({ cmd: "play", id, action })).toEqual({});
  await control({ cmd: "announce", turn: host.s.turn, text: "Hallo" });
  await expect.poll(() => screen.s.announcement).toBe("Hallo");
  players[2].socket.disconnect();
  await expect.poll(() => host.s.paused).toBe(true);
  const left = host.s.left;
  await control({ cmd: "extend", turn: host.s.turn });
  await expect.poll(() => host.s.left).toBe(left + 30000);
});
it("verweigert der normalen Steuerung Stellvertreteraktionen", async () => {
  const { host } = await group();
  await call((done) =>
    host.socket.emit("control", { cmd: "start", turn: 0 }, done),
  );
  await expect.poll(() => host.s.phase).toBe("cards");
  expect(host.panel?.director).toBeUndefined();
  expect(
    await call((done) =>
      host.socket.emit(
        "control",
        {
          cmd: "play",
          id: host.s.people[0].id,
          action: { turn: 1, kind: "ready", ids: [] },
        },
        done,
      ),
    ),
  ).toEqual({ error: "VERBOTEN" });
});
it("übernimmt Chronik und Vorlagen nach einem Neustart ohne aktive Spielleitung", async () => {
  const folder = mkdtempSync(pathJoin(tmpdir(), "rudel-data-"));
  const options = {
    port: 0,
    bind: "127.0.0.1",
    file: pathJoin(folder, "history.json"),
    web: "dist/web",
  };
  try {
    await server.close();
    server = await serve(options);
    const { host } = await group();
    const control = (req: Command) =>
      call((done) => host.socket.emit("control", req, done));
    const rules = { ...preset(), director: true, discussion: 55 };
    await control({ cmd: "configure", rules });
    await control({ cmd: "savePreset", name: "Abend", rules });
    const cards = host.s.people.map((p, i) => ({
      id: p.id,
      role: i === 0 ? ("wolf" as const) : ("villager" as const),
    }));
    expect(await control({ cmd: "deal", turn: 0, cards })).toEqual({});
    for (let turn = 1; turn <= 5; turn++)
      expect(await control({ cmd: "next", turn })).toEqual({});
    await expect.poll(() => host.s.phase).toBe("vote");
    expect(
      await control({
        cmd: "play",
        id: cards[1].id,
        action: { turn: 6, kind: "vote", ids: [cards[0].id] },
      }),
    ).toEqual({});
    await control({ cmd: "next", turn: 6 });
    await control({ cmd: "next", turn: 7 });
    await expect.poll(() => host.panel?.history.length).toBe(1);
    await server.close();
    server = await serve(options);
    const restored = await connect({ key: server.host.split("#")[1] });
    await expect
      .poll(() => restored.panel?.history[0]?.winner)
      .toBe("Das Dorf");
    expect(restored.panel?.profiles[0].name).toBe("Abend");
    expect(restored.s.rules.discussion).toBe(55);
    expect(restored.s.rules.director).toBe(false);
    expect(restored.s.people).toEqual([]);
    await call((done) =>
      restored.socket.emit("control", { cmd: "clearHistory" }, done),
    );
    await expect.poll(() => restored.panel?.history).toEqual([]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
