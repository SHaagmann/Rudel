import { expect, it } from "vitest";
import { Game } from "../packages/engine";
import {
  roles,
  preset,
  modes,
  type Role,
  type Choice,
} from "../packages/shared";

function seeded(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}
function pickAction(game: Game, id: string, random: () => number, now: number) {
  const options = game.personal(id).options.filter((o) => o.kind !== "skip");
  if (!options.length) return;
  const opt = options[Math.floor(random() * options.length)];
  const pool = [...opt.targets];
  const ids = Array.from(
    { length: opt.count },
    () => pool.splice(Math.floor(random() * pool.length), 1)[0],
  );
  game.act(id, { kind: opt.kind, turn: game.turn, ids }, now);
  return opt.kind;
}
it("spielt jede Solorolle bis zur Auflösung, ohne PC-Aktionen durch das Zeitlimit zu verlieren", () => {
  const random = seeded(457391),
    actions = new Set<Choice>(),
    winners = new Set<string>();
  for (const role of Object.keys(roles) as Role[]) {
    for (let n = 0; n < 100; n++) {
      const g = new Game(random);
      g.startSolo(0, role);
      const id = g.solo!;
      expect(g.personal(id).role).toBe(role);
      expect(
        g.publicView(0, "").people.filter((p) => p.bot && p.ready),
      ).toHaveLength(8);
      expect(g.tick(500000)).toBe(false);
      for (let i = 1; i < 100 && !g.winner; i++) {
        const now = i * 500000;
        const act = pickAction(g, id, random, now);
        if (act) actions.add(act);
        if (g.phase === "talk" && g.players[0].alive) {
          const target = g.living.find((p) => p.bot)!.id;
          g.speak(id, { turn: g.turn, kind: "vision", target }, now);
        }
        g.nextSolo(now, !g.players[0].alive && n % 2 === 0);
      }
      expect(g.phase).toBe("end");
      expect(g.record(50000000).roster?.filter((p) => p.bot)).toHaveLength(8);
      winners.add(g.winner!);
    }
  }
  for (const kind of [
    "inspect",
    "protect",
    "pair",
    "bite",
    "convert",
    "consult",
    "mark",
    "heal",
    "poison",
    "vote",
    "shoot",
  ] as const)
    expect(actions.has(kind), kind).toBe(true);
  for (const team of ["Das Dorf", "Das Rudel", "Der Narr"])
    expect(winners.has(team)).toBe(true);
}, 30000);
it("kombiniert zwei Handys mit Bots bei 5–20 Plätzen in allen Spielmodi", () => {
  const random = seeded(7298);
  for (const mode of modes)
    for (let total = 5; total <= 20; total++) {
      const g = new Game(random);
      g.rules = preset(mode);
      g.join("A", "Mila", 0);
      g.join("B", "Finn", 1);
      g.fill(total);
      expect(new Set(g.players.map((p) => p.name)).size).toBe(total);
      g.start(0);
      let now = 0;
      for (let step = 0; step < 500 && !g.winner; step++) {
        for (const id of ["A", "B"]) pickAction(g, id, random, now);
        now = g.deadline;
        g.tick(now);
      }
      expect(g.phase).toBe("end");
      g.reset();
      expect(g.players.filter((p) => p.bot)).toHaveLength(total - 2);
      g.fill(0);
      expect(g.players.map((p) => p.name)).toEqual(["Mila", "Finn"]);
    }
});
it("wartet auf menschliche Wölfe, auch bei manueller Leitung, und schützt Bot-Aktionen", () => {
  const g = new Game(seeded(23));
  g.rules.director = true;
  g.join("a", "Anna", 0, true);
  g.fill(6);
  const roles: Role[] = [
    "wolf",
    "wolf",
    "seer",
    "villager",
    "villager",
    "villager",
  ];
  g.start(
    0,
    g.players.map(({ id }, i) => ({ id, role: roles[i] })),
  );
  expect(() => g.fill(9)).toThrow();
  expect(() =>
    g.act(g.players[1].id, { turn: g.turn, kind: "ready", ids: [] }, 0),
  ).toThrow("VERBOTEN");
  g.advance(0);
  g.advance(0);
  g.advance(0);
  expect(g.phase).toBe("hunt");
  expect(g.personal(g.players[1].id).sent).toBeUndefined();
  g.act("a", { kind: "bite", ids: [g.players[4].id], turn: g.turn }, 0);
  expect(g.personal(g.players[1].id).sent).toBe(g.players[4].name);
  g.advance(0);
  expect(g.players[4].alive).toBe(false);
  g.advance(0);
  const speech = {
    kind: "accuse" as const,
    turn: g.turn,
    target: g.players[3].id,
  };
  g.pause(0, true);
  expect(() => g.speak("a", speech, 0)).toThrow();
  g.pause(0, false);
  g.speak("a", speech, 0);
  expect(() => g.speak("a", speech, 0)).toThrow();
  expect(g.publicView(0, "").debate?.some((c) => c.id === "a")).toBe(true);
  g.advance(0);
  expect(g.directorView()?.members[1].sent).toBe("Bestätigt");
  expect(g.directorView()?.members[1].kind).toBeUndefined();
  expect(g.publicView(0, "").debate).toBeUndefined();
  expect(g.publicView(0, "").people.some((p) => p.role)).toBe(false);
});
