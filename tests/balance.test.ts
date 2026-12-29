import { it, expect } from "vitest";
import { Game } from "../packages/engine";
import { isWolf, modes, preset } from "../packages/shared";
import { writeFileSync } from "node:fs";
// Deterministic stress model, never used to make decisions in a real round.
it.skipIf(!process.env.BALANCE)(
  "reproducible simulation across all sizes",
  () => {
    const rows = [
      "Modus;Personen;Dorf;Rudel;Narr;Unentschieden;Mittlere Nächte",
    ];
    for (const mode of modes)
      for (let n = 5; n <= 20; n++) {
        let seed = n + 42;
        const rng = () => {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          return seed / 2 ** 32;
        };
        const choice = (a: string[]) => a[Math.floor(rng() * a.length)];
        const winners = new Map<string, number>();
        let nights = 0;
        for (let trial = 0; trial < 100; trial++) {
          const g = new Game(rng);
          g.rules = preset(mode);
          for (let i = 0; i < n; i++) g.join(String(i), "P" + i, i % 16);
          g.start(0);
          let now = 0;
          const seen = new Set<string>();
          for (let step = 0; step < 500 && g.phase !== "end"; step++) {
            const prey = choice(
              g.living.filter((p) => !isWolf(p.role)).map((p) => p.id),
            );
            const known = g.living.some((p) => p.role === "seer")
              ? g.living.find((p) => seen.has(p.id) && isWolf(p.role))?.id
              : undefined;
            const suspect = choice(g.living.map((p) => p.id));
            for (const p of g.players) {
              const opts = g
                .personal(p.id)
                .options.filter((o) => o.kind !== "skip");
              if (!opts.length) continue;
              const o = opts[0],
                pool = [...o.targets];
              const ids: string[] = [];
              for (let i = 0; i < o.count; i++) {
                let target = choice(pool);
                if (o.kind === "bite") target = prey;
                if (o.kind === "vote") {
                  const suggested = isWolf(p.role)
                    ? prey
                    : known && rng() < 0.65
                      ? known
                      : rng() < 0.45
                        ? suspect
                        : target;
                  if (pool.includes(suggested)) target = suggested;
                }
                if (o.kind === "inspect") seen.add(target);
                if (o.kind === "bite" && opts.length > 1 && rng() < 0.35)
                  o.kind = "convert";
                ids.push(target);
                pool.splice(pool.indexOf(target), 1);
              }
              g.act(p.id, { turn: g.turn, ids, kind: o.kind }, now);
            }
            now = g.deadline;
            g.tick(now);
          }
          if (!g.winner) throw Error(mode + " " + n);
          winners.set(g.winner, (winners.get(g.winner) ?? 0) + 1);
          nights += g.night;
        }
        expect([...winners.values()].reduce((a, b) => a + b)).toBe(100);
        rows.push(
          [
            mode,
            n,
            ...["Das Dorf", "Das Rudel", "Der Narr", "Unentschieden"].map(
              (key) => winners.get(key) ?? 0,
            ),
            (nights / 100).toFixed(2),
          ].join(";"),
        );
      }
    writeFileSync("docs/simulation.csv", rows.join("\n") + "\n");
  },
  180000,
);
