import { describe, it, expect } from "vitest";
import { Game } from "../packages/engine";
import { deck } from "../packages/engine/deck";
import {
  type Choice,
  type Phase,
  type Role,
  preset,
  modes,
  isWolf,
} from "../packages/shared";

function setup(special: Role[] = ["wolf", "seer"], n = 5) {
  const g = new Game(() => 0.1);
  for (let i = 0; i < n; i++) g.join(String(i), "P" + i, i % 16);
  g.start(0);
  g.players.forEach((p, i) => (p.role = special[i] ?? "villager"));
  return g;
}
function act(g: Game, i: number, kind: Choice, ...ids: number[]) {
  g.act(String(i), { kind, ids: ids.map(String), turn: g.turn }, 0);
}
function until(g: Game, phase: Phase) {
  for (let i = 0; i < 20 && g.phase !== phase; i++) g.advance(0);
  expect(g.phase).toBe(phase);
}
describe("Verteilung", () => {
  for (const mode of modes)
    it(mode + " mit 5–20 Personen", () => {
      for (let n = 5; n <= 20; n++) {
        const roles = deck(preset(mode), n, () => 0.73);
        expect(roles).toHaveLength(n);
        const wolves = roles.filter(isWolf).length;
        expect(wolves).toBeGreaterThan(0);
        expect(wolves * 2).toBeLessThan(n);
      }
    });
  it("weist ungültige Gruppen und Rollen ab", () => {
    expect(() => setup([], 4)).toThrow();
    expect(() => deck({ ...preset(), wolves: 3 }, 6, Math.random)).toThrow();
    expect(() =>
      deck(
        { ...preset(), extra: ["fool", "alpha", "witch", "guard", "seer"] },
        5,
        Math.random,
      ),
    ).toThrow();
  });
});
describe("Spielzyklus", () => {
  it("läuft ausschließlich mit Serverzeit bis zum Dorfsieg und zurück in die Lobby", () => {
    const g = setup();
    for (let i = 0; i < 5; i++) act(g, i, "ready");
    expect(g.tick(1)).toBe(true);
    while (g.phase !== "watch") g.tick(g.deadline);
    act(g, 1, "inspect", 0);
    expect(g.personal("1").notes[0]).toContain("gehört zum Rudel");
    expect(JSON.stringify(g.publicView(0, "").people)).not.toContain("role");
    expect(g.personal("0").notes).toEqual([]);
    g.tick(g.deadline);
    act(g, 0, "bite", 2);
    g.tick(g.deadline);
    expect(g.players[2].alive).toBe(false);
    g.tick(g.deadline);
    g.tick(g.deadline);
    expect(() => act(g, 2, "vote", 0)).toThrow();
    act(g, 1, "vote", 0);
    g.tick(g.deadline);
    g.tick(g.deadline);
    expect(g.winner).toBe("Das Dorf");
    expect(g.publicView(0, "").people[0].role).toBe("wolf");
    const turn = g.turn;
    g.reset();
    expect(g.phase).toBe("lobby");
    expect(g.players).toHaveLength(5);
    expect(g.personal("1").notes).toEqual([]);
    expect(g.turn).toBeGreaterThan(turn);
  });
  it("pausiert die Frist und verwirft doppelte, verspätete und fremde Aktionen", () => {
    const g = setup();
    until(g, "watch");
    g.pause(2000, true);
    expect(g.tick(99999)).toBe(false);
    expect(g.left(99999)).toBe(28000);
    expect(() => act(g, 1, "inspect", 0)).toThrow();
    g.pause(50000, false);
    expect(g.deadline).toBe(78000);
    expect(() => act(g, 0, "inspect", 1)).toThrow();
    expect(() => act(g, 1, "inspect", 1)).toThrow();
    expect(() =>
      g.act("1", { turn: g.turn, ids: ["0"], kind: "inspect" }, 78000),
    ).toThrow();
    act(g, 1, "inspect", 0);
    expect(() => act(g, 1, "inspect", 2)).toThrow();
    expect(g.personal("1").notes).toHaveLength(1);
  });
  it("behält die Frist auch bei manueller Freigabe", () => {
    const g = setup();
    g.rules.manual = true;
    expect(g.tick(100000)).toBe(false);
    expect(() =>
      g.act("0", { kind: "ready", ids: [], turn: g.turn }, 100000),
    ).toThrow();
    g.advance(100001);
    expect(g.phase).toBe("dusk");
  });
  it("beschränkt die Stichwahl und schließt bei erneutem Gleichstand niemanden aus", () => {
    const g = setup();
    until(g, "vote");
    act(g, 1, "vote", 2);
    act(g, 3, "vote", 0);
    g.advance(0);
    expect(g.phase).toBe("runoff");
    expect(() => act(g, 1, "vote", 3)).toThrow();
    act(g, 1, "vote", 2);
    act(g, 3, "vote", 0);
    g.advance(0);
    expect(g.living).toHaveLength(5);
    expect(g.history.join()).not.toContain("→");
    g.advance(0);
    expect(g.night).toBe(2);
  });
  it("zeigt offene Stimmen an und überspringt deaktivierte Stichwahlen", () => {
    const g = setup();
    g.rules.open = true;
    g.rules.runoff = false;
    until(g, "vote");
    act(g, 1, "vote", 2);
    act(g, 0, "vote", 3);
    g.advance(0);
    expect(g.phase).toBe("verdict");
    expect(g.history.join()).toContain("P1 → P2");
  });
  it("wertet Rudelgleichstand als Enthaltung und prüft Parität nach dem Angriff", () => {
    const g = setup(["wolf", "wolf"]);
    until(g, "hunt");
    expect(() => act(g, 0, "bite", 1)).toThrow();
    act(g, 0, "bite", 2);
    expect(g.personal("1").pack.join()).toContain("P2");
    act(g, 1, "bite", 3);
    g.advance(0);
    expect(g.living.length).toBe(5);
    until(g, "hunt");
    act(g, 0, "bite", 2);
    g.advance(0);
    g.advance(0);
    expect(g.winner).toBe("Das Rudel");
  });
});
describe("Sonderrollen", () => {
  it("wartet mit der Siegprüfung auf den Jäger und wickelt das Paar ab", () => {
    const g = setup(["wolf", "wolf", "hunter", "cupid"]);
    until(g, "pair");
    act(g, 3, "pair", 0, 1);
    until(g, "hunt");
    act(g, 0, "bite", 2);
    until(g, "shot");
    expect(g.winner).toBeUndefined();
    act(g, 2, "shoot", 0);
    until(g, "end");
    expect(g.winner).toBe("Das Dorf");
    expect(g.living.length).toBe(2);
  });
  it("löst Schutz vor Heilung auf und verbraucht jeden Trank nur einmal", () => {
    const g = setup(["wolf", "guard", "witch"]);
    until(g, "watch");
    act(g, 1, "protect", 3);
    g.advance(0);
    act(g, 0, "bite", 3);
    g.advance(0);
    expect(() => act(g, 2, "heal", 3)).toThrow();
    act(g, 2, "poison", 4);
    g.advance(0);
    expect(g.players[4].alive).toBe(false);
    until(g, "hunt");
    act(g, 0, "bite", 1);
    g.advance(0);
    expect(() => act(g, 2, "poison", 0)).toThrow();
    act(g, 2, "heal", 1);
    g.advance(0);
    expect(g.players[1].alive).toBe(true);
    until(g, "hunt");
    act(g, 0, "bite", 1);
    g.advance(0);
    expect(g.personal("2").options).toHaveLength(0);
  });
  it("verwandelt nur einmal und verrät die Verwandlung nicht öffentlich", () => {
    const g = setup(["alpha"]);
    until(g, "hunt");
    act(g, 0, "convert", 1);
    g.advance(0);
    expect(g.personal("1").role).toBe("wolf");
    expect(g.publicView(0, "").people[1].role).toBeUndefined();
    until(g, "hunt");
    expect(() => act(g, 0, "convert", 2)).toThrow();
  });
  it("gibt dem Narr nur bei direkter Abwahl den Sieg", () => {
    const g = setup(["wolf", "fool"]);
    until(g, "vote");
    act(g, 0, "vote", 1);
    until(g, "end");
    expect(g.winner).toBe("Der Narr");
  });
  it("schont das erste Opfer und blockiert offene Stimmen bei geheimer Wahl", () => {
    const g = setup();
    g.rules.peace = true;
    g.rules.open = true;
    until(g, "hunt");
    act(g, 0, "bite", 1);
    until(g, "vote");
    expect(g.living).toHaveLength(5);
    g.event = "Geheime Wahl";
    act(g, 2, "vote", 0);
    g.advance(0);
    expect(g.history.join()).not.toContain("→");
  });
});
