import { it, expect, afterEach, beforeEach } from "vitest";
import { io, type Socket } from "socket.io-client";
import { serve } from "../apps/server";
import {
  preset,
  type PublicView,
  type PrivateView,
  type Reply,
  type Ack,
  type ServerEvents,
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
    revoked: false,
  };
  socket.on("state", (s) => (state.s = s));
  socket.on("personal", (p) => (state.personal = p));
  socket.on("admin", () => (state.admin = true));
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
