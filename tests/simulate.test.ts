import { it, expect } from "vitest";
import { Game } from "../packages/engine";
import { modes, preset } from "../packages/shared";

for (const mode of modes)
  it("spielt " + mode + " automatisch von 5 bis 20 Personen", () => {
    for (let n = 5; n <= 20; n++) {
      let seed = n + 123;
      const rng = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
      };
      const g = new Game(rng);
      g.rules = preset(mode);
      for (let i = 0; i < n; i++) g.join(String(i), "P" + i, i % 16);
      g.start(0);
      let now = 0;
      for (let step = 0; step < 500 && g.phase !== "end"; step++) {
        for (const p of g.players) {
          const options = g
            .personal(p.id)
            .options.filter((o) => o.kind !== "skip");
          if (!options.length) continue;
          const action = options[Math.floor(rng() * options.length)];
          const targets = [...action.targets],
            ids = [];
          for (let i = 0; i < action.count; i++)
            ids.push(targets.splice(Math.floor(rng() * targets.length), 1)[0]);
          g.act(p.id, { turn: g.turn, ids, kind: action.kind }, now);
        }
        now = g.deadline;
        expect(g.tick(now)).toBe(true);
      }
      expect(g.phase).toBe("end");
      expect(g.winner).toBeTruthy();
      expect(g.publicView(now, "").people.every((p) => p.role)).toBe(true);
    }
  });
