import { it, expect } from "vitest";
import { Game } from "../packages/engine";
import { type Role, type Phase, type Choice } from "../packages/shared";
function table(
  roles: Role[] = ["wolf", "seer", "villager", "villager", "villager"],
) {
  const game = new Game(() => 0);
  game.rules.director = true;
  roles.forEach((role, i) => game.join(String(i), "Spieler " + i, i, true));
  game.start(
    0,
    roles.map((role, i) => ({ id: String(i), role })),
  );
  return game;
}
function act(g: Game, id: number, kind: Choice, ...ids: number[]) {
  g.act(String(id), { turn: g.turn, kind, ids: ids.map(String) }, 8000000);
}
function to(g: Game, phase: Phase) {
  for (let i = 0; i < 20 && g.phase !== phase; i++) g.advance(0);
  expect(g.phase).toBe(phase);
}
it("leitet ohne Frist, respektiert Pause und verhindert doppelte Eingaben", () => {
  const g = table();
  expect(g.tick(9999999)).toBe(false);
  act(g, 1, "ready");
  expect(() => act(g, 1, "ready")).toThrow();
  to(g, "watch");
  g.pause(100, true);
  expect(() => act(g, 1, "inspect", 0)).toThrow();
  g.pause(200, false);
  act(g, 1, "inspect", 0);
  expect(g.directorView()?.members[1].notes[0]).toContain("gehört zum Rudel");
  expect(JSON.stringify(g.publicView(0, ""))).not.toContain("gehört zum Rudel");
  expect(g.publicView(0, "").people.some((p) => p.role)).toBe(false);
});
it("schützt die geheime Einzelstimme auch vor der Spielleitung", () => {
  const g = table();
  to(g, "vote");
  act(g, 2, "vote", 0);
  const m = g.directorView()!.members[2];
  expect(m.sent).toBe("Bestätigt");
  expect(m.kind).toBeUndefined();
  to(g, "end");
  expect(g.winner).toBe("Das Dorf");
  expect(g.record(1000).log?.join()).not.toContain("→");
  expect(g.record(1000).roster?.filter((x) => x.won)).toHaveLength(4);
  g.reset();
  expect(g.directorView()).toBeUndefined();
  expect(g.players.every((p) => p.table)).toBe(true);
});
it("verwirft fehlerhafte und unberechtigte Zuteilungen", () => {
  expect(() => table(["wolf", "seer", "seer", "hunter", "villager"])).toThrow();
  expect(() =>
    table(["villager", "seer", "witch", "guard", "hunter"]),
  ).toThrow();
  expect(() => table(["wolf", "wolf", "wolf", "guard", "hunter"])).toThrow();
  const g = new Game();
  expect(() => g.join("a", "A", 0, true)).toThrow();
  expect(() => g.start(0, [])).toThrow("VERBOTEN");
});
it("Rabenstimme zählt nur bei der ersten Wahl", () => {
  const g = table(["wolf", "raven", "hunter", "seer", "villager"]);
  to(g, "watch");
  act(g, 1, "mark", 0);
  to(g, "vote");
  act(g, 2, "vote", 3);
  g.advance(0);
  expect(g.phase).toBe("runoff");
  act(g, 2, "vote", 3);
  g.advance(0);
  expect(g.players[3].alive).toBe(false);
  expect(g.players[0].alive).toBe(true);
});
it("Rüstung hält genau einen Angriff ab, Medium befragt nur Tote", () => {
  const g = table(["wolf", "knight", "medium", "villager", "villager"]);
  to(g, "watch");
  expect(() => act(g, 2, "consult", 1)).toThrow();
  to(g, "hunt");
  act(g, 0, "bite", 1);
  g.advance(0);
  expect(g.players[1].alive).toBe(true);
  to(g, "hunt");
  act(g, 0, "bite", 1);
  g.advance(0);
  expect(g.players[1].alive).toBe(false);
  to(g, "watch");
  act(g, 2, "consult", 1);
  expect(g.personal("2").notes.join()).toContain("Ritter");
  expect(JSON.stringify(g.publicView(0, ""))).not.toContain("Ritter");
});
it("setzt den Ereignispool um und schützt die Ansage vor Übernahme in die nächste Phase", () => {
  const g = table();
  g.rules.random = true;
  g.rules.eventPool = ["Amnestie"];
  g.announcement = "Willkommen";
  g.advance(0);
  expect(g.publicView(1, "").announcement).toBeUndefined();
  expect(g.event).toBe("Amnestie");
  to(g, "talk");
  g.advance(0);
  expect(g.phase).toBe("verdict");
});
it("belohnt nur erfolgreiche Jagden und prüft das MVP der Gewinner", () => {
  const g = table(["wolf", "witch", "seer", "villager", "villager"]);
  to(g, "watch");
  act(g, 2, "inspect", 0);
  to(g, "hunt");
  act(g, 0, "bite", 3);
  to(g, "potion");
  act(g, 1, "heal", 3);
  to(g, "vote");
  act(g, 1, "vote", 0);
  to(g, "end");
  expect(g.awards.join()).not.toContain("Erfolgreichster Werwolf");
  expect(g.mvp).toBe("Spieler 1, Spieler 2");
});
