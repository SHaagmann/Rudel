import {
  events,
  isWolf,
  preset,
  type Action,
  type Choice,
  type EventName,
  type Option,
  type Phase,
  type PrivateView,
  type PublicView,
  type Role,
  type Rules,
} from "../shared";
import { deck } from "./deck";

type Player = {
  id: string;
  name: string;
  avatar: number;
  online: boolean;
  alive: boolean;
  role: Role;
  notes: string[];
  hits: number;
  suspicions: number;
  attacks: number;
};
function leaders(ids: string[]) {
  const counts = new Map<string, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const ranked = [...counts].sort((a, b) => b[1] - a[1]);
  return {
    ranked,
    top: ranked.filter((x) => x[1] === ranked[0][1]).map((x) => x[0]),
  };
}
export class Game {
  players: Player[] = [];
  rules = preset();
  phase: Phase = "lobby";
  turn = 0;
  night = 0;
  deadline = 0;
  paused = false;
  remaining = 0;
  message = "Versammelt euch im Dorf.";
  history: string[] = [];
  tally: string[] = [];
  event?: EventName;
  awards: string[] = [];
  winner?: string;
  private actions = new Map<string, Action>();
  private lovers: string[] = [];
  private protectedId?: string;
  private victim?: string;
  private converted?: string;
  private used = new Set<Choice>();
  private candidates: string[] = [];
  private hunter?: string;
  private afterNight = false;
  private foolWon = false;
  private secrets: string[] = [];
  constructor(private readonly random: () => number = Math.random) {}
  get living() {
    return this.players.filter((p) => p.alive);
  }
  private find(id: string) {
    return this.players.find((p) => p.id === id)!;
  }
  private has(role: Role) {
    return this.players.some((p) => p.role === role);
  }
  private name(id: string) {
    return this.find(id).name;
  }
  join(id: string, name: string, avatar: number) {
    if (this.phase !== "lobby" || this.players.length >= 20)
      throw Error("LOBBY_ZU");
    if (
      this.players.some(
        (p) => p.name.toLowerCase() === name.toLowerCase() || p.id === id,
      )
    )
      throw Error("NAME_BELEGT");
    this.players.push({
      id,
      name,
      avatar,
      alive: true,
      online: true,
      role: "villager",
      notes: [],
      hits: 0,
      suspicions: 0,
      attacks: 0,
    });
  }
  reset() {
    if (this.phase !== "end") throw Error("PHASE");
    const group = this.players;
    Object.assign(this, new Game(this.random), {
      turn: this.turn + 1,
      rules: this.rules,
    });
    for (const p of group) {
      this.join(p.id, p.name, p.avatar);
      this.find(p.id).online = p.online;
    }
  }
  start(now: number) {
    if (this.phase !== "lobby") throw Error("PHASE");
    const roles = deck(this.rules, this.players.length, this.random);
    this.players.forEach((p, i) => (p.role = roles[i]));
    this.enter(
      "cards",
      now,
      60,
      "Lest eure geheimen Rollen und bestätigt auf dem Handy.",
    );
  }
  left(now: number) {
    return this.paused ? this.remaining : Math.max(0, this.deadline - now);
  }
  pause(now: number, paused: boolean) {
    if (
      this.paused === paused ||
      this.phase === "lobby" ||
      this.phase === "end"
    )
      throw Error("PHASE");
    if (paused) this.remaining = this.left(now);
    else this.deadline = now + this.remaining;
    this.paused = paused;
  }
  tick(now: number) {
    if (
      this.paused ||
      this.rules.manual ||
      this.phase === "lobby" ||
      this.phase === "end"
    )
      return false;
    if (
      !this.left(now) ||
      (this.phase === "cards" && this.actions.size === this.players.length)
    ) {
      this.advance(now);
      return true;
    }
    return false;
  }
  private enter(phase: Phase, now: number, seconds: number, message: string) {
    this.turn++;
    this.phase = phase;
    this.deadline = now + seconds * 1000;
    this.message = message;
    this.actions.clear();
  }
  private options(p: Player): Option[] {
    if (this.actions.has(p.id)) return [];
    const all = this.living.map((x) => x.id),
      others = all.filter((id) => id !== p.id);
    const opts: Option[] = [];
    const add = (kind: Choice, targets: string[] = [], count = 1) => {
      if (targets.length >= count) opts.push({ kind, targets, count });
    };
    if (this.phase === "shot" && this.hunter === p.id) add("shoot", all);
    if (p.alive)
      switch (this.phase) {
        case "cards":
          add("ready", [], 0);
          return opts;
        case "pair":
          if (p.role === "cupid") add("pair", all, 2);
          break;
        case "watch":
          if (p.role === "seer") add("inspect", others);
          if (p.role === "guard") add("protect", all);
          break;
        case "hunt":
          if (isWolf(p.role)) {
            const prey = all.filter((id) => !isWolf(this.find(id).role));
            add("bite", prey);
            if (
              p.role === "alpha" &&
              (this.rules.alphaRepeat || !this.used.has("convert"))
            )
              add("convert", prey);
          }
          break;
        case "potion":
          if (p.role === "witch") {
            if (this.victim && !this.used.has("heal"))
              add("heal", [this.victim]);
            if (!this.used.has("poison")) add("poison", others);
          }
          break;
        case "runoff":
          add(
            "vote",
            others.filter((id) => this.candidates.includes(id)),
          );
          break;
        case "vote":
          add("vote", others);
          break;
      }
    if (opts.length) add("skip", [], 0);
    return opts;
  }
  act(id: string, a: Action, now: number) {
    const p = this.find(id);
    if (!p || a.turn !== this.turn || this.paused || !this.left(now))
      throw Error("ABGELAUFEN");
    const opt = this.options(p).find((o) => o.kind === a.kind);
    if (
      !opt ||
      a.ids.length !== opt.count ||
      new Set(a.ids).size !== a.ids.length ||
      a.ids.some((t) => !opt.targets.includes(t))
    )
      throw Error("UNGÜLTIGE_AKTION");
    this.actions.set(p.id, a);
    if (a.kind === "inspect") {
      const hit = isWolf(this.find(a.ids[0]).role);
      if (hit) p.hits++;
      p.notes.push(
        "Nacht " +
          this.night +
          " · " +
          this.name(a.ids[0]) +
          (hit ? " gehört zum Rudel." : " gehört nicht zum Rudel."),
      );
      this.secrets.push("Seher prüft " + this.name(a.ids[0]));
    }
  }
  personal(id: string): PrivateView {
    const p = this.find(id),
      a = this.actions.get(id);
    const pack = isWolf(p.role)
      ? this.players
          .filter((x) => isWolf(x.role) && x.id !== id)
          .map((x) => {
            const target =
              this.phase === "hunt" && p.alive
                ? this.actions.get(x.id)?.ids[0]
                : undefined;
            return x.name + (target ? " → " + this.name(target) : "");
          })
      : [];
    const notes = [...p.notes];
    if (
      this.phase === "potion" &&
      p.role === "witch" &&
      p.alive &&
      !this.used.has("heal")
    )
      notes.push(
        this.victim
          ? "Bedroht · " + this.name(this.victim)
          : "Niemand braucht Heilung.",
      );
    return {
      id,
      role: this.phase === "lobby" ? undefined : p.role,
      notes,
      pack,
      options: this.options(p),
      sent:
        a &&
        (a.kind === "skip"
          ? "Enthalten"
          : a.ids.map((id) => this.name(id)).join(" & ") || "Bereit"),
    };
  }
  publicView(now: number, join: string): PublicView {
    const {
      phase,
      turn,
      night,
      paused,
      message,
      rules,
      winner,
      history,
      awards,
      event,
      tally,
    } = this;
    return {
      phase,
      turn,
      night,
      paused,
      message,
      rules,
      winner,
      history,
      awards,
      event,
      tally,
      join,
      left: this.left(now),
      people: this.players.map(({ id, name, avatar, online, alive, role }) => ({
        id,
        name,
        avatar,
        online,
        alive,
        ready: phase === "cards" && this.actions.has(id),
        ...(phase === "end" || (rules.reveal && !alive) ? { role } : {}),
      })),
    };
  }
  private target(kind: Choice) {
    return [...this.actions.values()].find((a) => a.kind === kind)?.ids[0];
  }
  private beginNight(now: number) {
    this.night++;
    this.tally = [];
    this.candidates = [];
    this.protectedId = this.victim = this.converted = undefined;
    this.event = this.rules.random
      ? events[Math.floor(this.random() * events.length)]
      : undefined;
    if (this.event)
      this.history.push("Nacht " + this.night + " · " + this.event);
    this.enter(
      "dusk",
      now,
      6,
      this.night % 2
        ? "Die Nacht bricht herein. Das Dorf schläft ein."
        : "Die letzte Laterne erlischt. Schließt die Augen.",
    );
  }
  private resolveHunt() {
    const { top } = leaders([...this.actions.values()].flatMap((a) => a.ids));
    if (top.length !== 1) return;
    const id = top[0];
    if (this.rules.peace && this.night === 1) return;
    if (this.protectedId === id && this.event !== "Blutmond") {
      this.secrets.push("Schutz für " + this.name(id));
      return;
    }
    if (this.target("convert") === id && this.find(id).role === "villager") {
      this.converted = id;
      this.used.add("convert");
    } else this.victim = id;
    for (const [actor, a] of this.actions)
      if (a.ids[0] === id) this.find(actor).attacks++;
  }
  private eliminate(ids: string[]) {
    const lost: string[] = [];
    for (const id of ids) {
      const p = this.find(id);
      if (!p.alive) continue;
      p.alive = false;
      lost.push(p.name);
      if (p.role === "hunter") this.hunter = id;
      if (this.lovers.includes(id)) ids.push(...this.lovers);
    }
    return lost;
  }
  private announce(
    now: number,
    phase: "verdict" | "dawn",
    message: string,
    dead: string[],
  ) {
    this.afterNight = phase === "dawn";
    const words =
      dead.length && (this.rules.lastWords || this.event === "Letzte Worte");
    this.history.push(
      (this.afterNight ? "Nacht " : "Tag ") + this.night + " · " + message,
    );
    this.enter(
      phase,
      now,
      words ? 20 : 8,
      message + (words ? " Ihr dürft noch letzte Worte sagen." : ""),
    );
  }
  private resolveNight(now: number) {
    const poison = this.target("poison"),
      heal = this.target("heal");
    if (heal) {
      this.used.add("heal");
      this.secrets.push("Geheilt · " + this.name(heal));
    }
    if (poison) {
      this.used.add("poison");
      this.secrets.push("Vergiftet · " + this.name(poison));
    }
    if (this.converted) {
      const p = this.find(this.converted);
      p.role = "wolf";
      p.notes.push("Du wurdest verwandelt. Du spielst jetzt für das Rudel.");
      this.secrets.push("Verwandelt · " + p.name);
    }
    const dead = this.eliminate(
      [heal ? undefined : this.victim, poison].filter((x): x is string => !!x),
    );
    this.announce(
      now,
      "dawn",
      dead.length
        ? "In der Nacht ausgeschieden · " + dead.join(", ")
        : "Alle haben die Nacht überlebt.",
      dead,
    );
  }
  private resolveVote(now: number) {
    const votes = [...this.actions].filter(([, a]) => a.kind === "vote");
    const { ranked, top } = leaders(votes.map(([, a]) => a.ids[0]));
    this.tally = ranked.map(([id, n]) => this.name(id) + " · " + n);
    if (this.rules.open && this.event !== "Geheime Wahl") {
      for (const [id, a] of votes)
        if (!isWolf(this.find(a.ids[0]).role)) this.find(id).suspicions++;
      this.tally.push(
        ...votes.map(([id, a]) => this.name(id) + " → " + this.name(a.ids[0])),
      );
    }
    this.history.push(
      (this.phase === "runoff" ? "Stichwahl" : "Wahl") +
        " " +
        this.night +
        " · " +
        (this.tally.join(", ") || "Keine Stimmen"),
    );
    if (top.length > 1 && this.rules.runoff && this.phase === "vote") {
      this.candidates = top;
      return this.enter(
        "runoff",
        now,
        this.rules.vote,
        "Gleichstand. Wählt zwischen " +
          top.map((id) => this.name(id)).join(", ") +
          ".",
      );
    }
    if (top.length !== 1)
      return this.announce(
        now,
        "verdict",
        top.length
          ? "Gleichstand. Alle bleiben im Dorf."
          : "Keine Stimmen. Alle bleiben im Dorf.",
        [],
      );
    const p = this.find(top[0]);
    this.foolWon = p.role === "fool";
    const dead = this.eliminate(top);
    this.announce(
      now,
      "verdict",
      "Das Dorf wählt " +
        p.name +
        "." +
        (dead.length > 1 ? " Mit ausgeschieden · " + dead[1] : ""),
      dead,
    );
  }
  stop(now: number, winner = "Abgebrochen") {
    if (this.phase === "lobby" || this.phase === "end") throw Error("PHASE");
    this.winner = winner;
    this.paused = false;
    this.event = undefined;
    this.history.push(...this.secrets);
    for (const [key, title] of [
      ["hits", "Bester Ermittler"],
      ["attacks", "Meiste gemeinsame Jagdtreffer"],
      ["suspicions", "Häufigste falsche Verdächtigungen bei offenen Wahlen"],
    ] as const) {
      const max = Math.max(...this.players.map((p) => p[key]));
      if (max)
        this.awards.push(
          title +
            " · " +
            this.players
              .filter((p) => p[key] === max)
              .map((p) => p.name)
              .join(", ") +
            " (" +
            max +
            ")",
        );
    }
    if (this.living.length)
      this.awards.push(
        "Überlebt · " + this.living.map((p) => p.name).join(", "),
      );
    this.enter(
      "end",
      now,
      0,
      winner === "Abgebrochen"
        ? "Die Runde wurde beendet."
        : winner === "Unentschieden"
          ? "Niemand hat überlebt."
          : winner + " gewinnt!",
    );
  }
  private continueAfterLoss(now: number) {
    if (this.hunter && this.living.length)
      return this.enter(
        "shot",
        now,
        this.rules.night,
        "Der Jäger darf einen letzten Schuss abgeben.",
      );
    const n = this.living.length,
      w = this.living.filter((p) => isWolf(p.role)).length;
    if (this.foolWon) return this.stop(now, "Der Narr");
    if (!n || !w || 2 * w >= n)
      return this.stop(
        now,
        !n ? "Unentschieden" : !w ? "Das Dorf" : "Das Rudel",
      );
    if (!this.afterNight) return this.beginNight(now);
    if (this.event === "Stummes Dorf") return this.vote(now);
    this.enter(
      "talk",
      now,
      this.rules.discussion,
      "Wer gehört zum Rudel? Diskutiert jetzt eure Verdächtigungen.",
    );
  }
  private vote(now: number) {
    if (this.event === "Amnestie")
      return this.announce(
        now,
        "verdict",
        "Amnestie. Heute entfällt die Wahl.",
        [],
      );
    this.enter(
      "vote",
      now,
      this.rules.vote,
      "Wählt auf eurem Handy, wer das Dorf verlassen muss.",
    );
  }
  advance(now: number) {
    if (this.paused) throw Error("PAUSE");
    const t = this.rules.night;
    switch (this.phase) {
      case "cards":
        return this.beginNight(now);
      case "dusk":
        if (this.night === 1 && this.has("cupid"))
          return this.enter("pair", now, t, "Amor verbindet zwei Herzen.");
        return this.watch(now);
      case "pair": {
        this.lovers =
          [...this.actions.values()].find((a) => a.kind === "pair")?.ids ?? [];
        for (const id of this.lovers)
          this.find(id).notes.push(
            "Dein Herz ist verbunden mit " +
              this.name(this.lovers.find((x) => x !== id)!) +
              ".",
          );
        if (this.lovers.length)
          this.secrets.push(
            "Liebespaar · " +
              this.lovers.map((id) => this.name(id)).join(" & "),
          );
        return this.watch(now);
      }
      case "watch":
        this.protectedId = this.target("protect");
        return this.hunt(now);
      case "hunt":
        this.resolveHunt();
        if (this.has("witch"))
          return this.enter(
            "potion",
            now,
            t,
            "Die Hexe entscheidet über ihre Tränke.",
          );
        return this.resolveNight(now);
      case "potion":
        return this.resolveNight(now);
      case "verdict":
      case "dawn":
        return this.continueAfterLoss(now);
      case "shot": {
        this.hunter = undefined;
        const id = this.target("shoot");
        if (!id) return this.continueAfterLoss(now);
        const dead = this.eliminate([id]);
        return this.announce(
          now,
          this.afterNight ? "dawn" : "verdict",
          "Nach dem letzten Schuss ausgeschieden · " + dead.join(", "),
          dead,
        );
      }
      case "talk":
        return this.vote(now);
      case "runoff":
      case "vote":
        return this.resolveVote(now);
      default:
        throw Error("PHASE");
    }
  }
  private watch(now: number) {
    if (!this.has("seer") && !this.has("guard")) return this.hunt(now);
    this.enter(
      "watch",
      now,
      this.rules.night,
      "Die Nachtwache beginnt. Prüft eure Aufgaben.",
    );
  }
  private hunt(now: number) {
    this.enter(
      "hunt",
      now,
      this.rules.night,
      "Die Werwölfe erwachen und wählen ihr Opfer.",
    );
  }
}
