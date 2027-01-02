import {
  roles,
  type DirectorView,
  type RecordView,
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
  type Speech,
} from "../shared";
import { deck } from "./deck";
import { BotCouncil } from "./bots";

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
  table: boolean;
  bot: boolean;
  accused: number;
  escaped: number;
  saves: number;
  correct: number;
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
  announcement?: string;
  mvp?: string;
  startedAt = 0;
  private mark?: string;
  private armourBroken = false;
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
  private council: BotCouncil;
  solo?: string;
  constructor(private readonly random: () => number = Math.random) {
    this.council = new BotCouncil(random);
  }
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
  join(id: string, name: string, avatar: number, table = false, bot = false) {
    if (table && !this.rules.director) throw Error("VERBOTEN");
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
      table,
      bot,
      accused: 0,
      escaped: 0,
      saves: 0,
      correct: 0,
    });
  }
  fill(total: number) {
    if (this.phase !== "lobby") throw Error("PHASE");
    if (!Number.isInteger(total) || total < 0 || total > 20)
      throw Error("SPIELERZAHL");
    const names = [
      "Mila",
      "Finn",
      "Lina",
      "Tom",
      "Nora",
      "Juri",
      "Alva",
      "Ben",
      "Ida",
      "Emil",
      "Lea",
      "Oskar",
      "Tilda",
      "Paul",
      "Ada",
      "Lukas",
      "Mira",
      "Theo",
      "Ella",
      "Max",
    ];
    // A concurrent phone join must never evict a seat during a fill request.
    if (total === 0) this.players = this.players.filter((p) => !p.bot);
    while (this.players.length < total) {
      const i = names.findIndex(
        (n) =>
          !this.players.some((p) => p.name.toLowerCase() === n.toLowerCase()),
      );
      const avatar = Array.from(
        { length: 16 },
        (_, a) => (a + i + 1) % 16,
      ).find((a) => !this.players.some((p) => p.avatar === a));
      this.join("bot-" + i, names[i], avatar ?? (i + 1) % 16, false, true);
    }
  }
  startSolo(now: number, choice?: Role) {
    if (this.phase !== "lobby" || this.players.length) throw Error("PHASE");
    const all = Object.keys(roles) as Role[];
    const role = choice ?? all[Math.floor(this.random() * all.length)];
    const extra: Rules["extra"] = ["seer", "witch", "hunter", "guard"];
    if (role === "alpha") extra.push(role);
    else if (role !== "villager" && role !== "wolf" && !extra.includes(role))
      extra[3] = role;
    this.rules = {
      ...preset(),
      mode: "Eigene Regeln",
      wolves: 2,
      extra,
      open: true,
      manual: true,
      theme: this.rules.theme,
      musicTheme: this.rules.musicTheme,
      music: this.rules.music,
      fx: this.rules.fx,
      speech: this.rules.speech,
    };
    this.solo = "solo";
    this.join(this.solo, "Robin", 0);
    this.fill(9);
    this.start(now, undefined, role);
    this.message = "Lies deine Rolle und bestätige, wenn du bereit bist.";
  }
  nextSolo(now: number, finish = false) {
    if (
      !this.solo ||
      this.paused ||
      this.phase === "end" ||
      this.personal(this.solo).options.length ||
      (finish && this.find(this.solo).alive)
    )
      throw Error("UNGÜLTIGE_AKTION");
    // Stay on public results and every pending human choice, including the
    // hunter's last shot. An eliminated player can also watch one day at a time.
    for (let i = 0; i < 200; i++) {
      this.advance(now);
      if (
        this.winner ||
        this.personal(this.solo).options.length ||
        (!finish && ["dawn", "talk", "runoff", "verdict"].includes(this.phase))
      )
        return;
    }
  }
  reset() {
    if (this.phase !== "end") throw Error("PHASE");
    const group = this.players;
    Object.assign(this, new Game(this.random), {
      turn: this.turn + 1,
      rules: this.rules,
    });
    for (const p of group) {
      this.join(p.id, p.name, p.avatar, p.table, p.bot);
      this.find(p.id).online = p.online;
    }
  }
  start(now: number, cards?: { id: string; role: Role }[], soloRole?: Role) {
    if (this.phase !== "lobby") throw Error("PHASE");
    if (!this.rules.director && this.players.some((p) => p.table))
      throw Error("TISCH");
    let dealt: Role[];
    if (cards) {
      if (!this.rules.director) throw Error("VERBOTEN");
      const byId = new Map(cards.map((c) => [c.id, c.role]));
      if (
        cards.length !== this.players.length ||
        this.players.some((p) => !byId.has(p.id))
      )
        throw Error("KARTEN");
      dealt = this.players.map((p) => byId.get(p.id)!);
      const wolves = dealt.filter(isWolf).length;
      // Public configuration must not retain the order of the assigned seats.
      const extra = dealt
        .filter((r) => r !== "wolf" && r !== "villager")
        .sort();
      if (!wolves || new Set(extra).size !== extra.length)
        throw Error("KARTEN");
      const custom = {
        ...this.rules,
        mode: "Eigene Regeln" as const,
        wolves,
        extra,
      };
      deck(custom, dealt.length, this.random);
      this.rules = custom;
    } else dealt = deck(this.rules, this.players.length, this.random);
    if (soloRole) {
      const i = dealt.indexOf(soloRole);
      if (!this.solo || i < 0) throw Error("KARTEN");
      [dealt[0], dealt[i]] = [dealt[i], dealt[0]];
    }
    this.players.forEach((p, i) => (p.role = dealt[i]));
    this.startedAt = now;
    this.enter(
      "cards",
      now,
      60,
      this.rules.director
        ? "Die Spielleitung verteilt die Rollen. Bewahrt euer Geheimnis."
        : "Lest eure geheimen Rollen und bestätigt auf dem Handy.",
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
      this.rules.director ||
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
    this.announcement = undefined;
    this.turn++;
    this.phase = phase;
    this.deadline = now + seconds * 1000;
    this.message = message;
    this.actions.clear();
    if (!this.players.some((p) => p.bot)) return;
    if (phase === "talk")
      this.council.discuss(
        this.players,
        (id) => this.friends(id),
        (id) => isWolf(this.find(id).role),
      );
    this.playBots();
  }
  private friends(id: string) {
    const pack = isWolf(this.find(id).role);
    return this.players
      .filter(
        (p) =>
          p.id !== id &&
          ((pack && isWolf(p.role)) ||
            (this.lovers.includes(id) && this.lovers.includes(p.id))),
      )
      .map((p) => p.id);
  }
  private playBots(force = false) {
    // Give the human wolves time to agree. Resolve their visible pack votes
    // before bot wolves act, even when the host advances early.
    if (
      this.phase === "hunt" &&
      !force &&
      this.living.some((p) => !p.bot && this.options(p).length)
    )
      return;
    const votes =
      this.phase === "hunt"
        ? leaders([...this.actions.values()].flatMap((a) => a.ids)).top
        : [];
    let prey: string | undefined = votes.length
      ? votes[Math.floor(this.random() * votes.length)]
      : undefined;
    for (const bot of this.players) {
      if (!bot.bot) continue;
      const options = this.options(bot);
      if (!options.length) continue;
      const choice = this.council.decide(
        bot.id,
        options,
        this.turn,
        this.night,
        this.friends(bot.id),
        prey,
        this.solo,
      );
      this.applyAction(bot, choice);
      if (this.phase === "hunt") prey = choice.ids[0];
    }
  }
  speak(id: string, speech: Speech, now: number) {
    if (
      this.phase !== "talk" ||
      this.turn !== speech.turn ||
      this.paused ||
      (!this.solo && !this.rules.director && !this.left(now))
    )
      throw Error("ABGELAUFEN");
    if (!this.living.some((p) => p.bot)) throw Error("VERBOTEN");
    this.council.speak(this.players, id, speech);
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
          if (p.role === "raven") add("mark", others);
          if (p.role === "medium")
            add(
              "consult",
              this.players.filter((x) => !x.alive).map((x) => x.id),
            );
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
    if (p?.bot) throw Error("VERBOTEN");
    if (
      !p ||
      a.turn !== this.turn ||
      this.paused ||
      (!this.solo && !this.rules.director && !this.left(now))
    )
      throw Error("ABGELAUFEN");
    this.applyAction(p, a);
    if (this.phase === "hunt" && this.players.some((p) => p.bot))
      this.playBots();
  }
  private applyAction(p: Player, a: Action) {
    const opt = this.options(p).find((o) => o.kind === a.kind);
    if (
      !opt ||
      a.ids.length !== opt.count ||
      new Set(a.ids).size !== a.ids.length ||
      a.ids.some((t) => !opt.targets.includes(t))
    )
      throw Error("UNGÜLTIGE_AKTION");
    this.actions.set(p.id, a);
    if (a.kind === "consult") {
      const target = this.find(a.ids[0]);
      p.notes.push(
        "Nacht " +
          this.night +
          " · " +
          target.name +
          " war " +
          roles[target.role][0] +
          ".",
      );
      this.secrets.push(
        "Nacht " + this.night + " · Medium befragt " + target.name,
      );
    }
    if (a.kind === "inspect") {
      const hit = isWolf(this.find(a.ids[0]).role);
      if (p.bot) this.council.observe(p.id, a.ids[0], hit);
      if (hit) p.hits++;
      p.notes.push(
        "Nacht " +
          this.night +
          " · " +
          this.name(a.ids[0]) +
          (hit ? " gehört zum Rudel." : " gehört nicht zum Rudel."),
      );
      this.secrets.push(
        "Nacht " +
          this.night +
          " · Seher prüft " +
          this.name(a.ids[0]) +
          (hit ? " (Rudel)" : " (kein Wolf)"),
      );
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
      turn: this.turn,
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
  directorView(): DirectorView | undefined {
    if (!this.rules.director || this.phase === "lobby" || this.phase === "end")
      return;
    const secretVote =
      ["vote", "runoff"].includes(this.phase) &&
      (!this.rules.open || this.event === "Geheime Wahl");
    return {
      members: this.players.map(({ id }) => {
        const view = this.personal(id);
        if (secretVote && view.sent) return { ...view, sent: "Bestätigt" };
        return { ...view, kind: this.actions.get(id)?.kind };
      }),
      lovers: [...this.lovers],
      spent: [...this.used],
      victim: this.victim,
      protected: this.protectedId,
      mark: this.mark,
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
      announcement: this.announcement,
      mvp: this.mvp,
      left: this.left(now),
      ...(phase === "talk" && this.living.some((p) => p.bot)
        ? {
            debate: [...this.council.debate],
            speakers: [...this.council.speakers],
          }
        : {}),
      people: this.players.map(
        ({ id, name, avatar, online, alive, role, table, bot }) => ({
          ...(bot ? { bot } : {}),
          table,
          id,
          name,
          avatar,
          online,
          alive,
          ready: phase === "cards" && this.actions.has(id),
          ...(phase === "end" || (rules.reveal && !alive) ? { role } : {}),
        }),
      ),
    };
  }
  private target(kind: Choice) {
    return [...this.actions.values()].find((a) => a.kind === kind)?.ids[0];
  }
  private beginNight(now: number) {
    this.night++;
    this.mark = undefined;
    this.tally = [];
    this.candidates = [];
    this.protectedId = this.victim = this.converted = undefined;
    this.event = this.rules.random
      ? this.rules.eventPool[
          Math.floor(this.random() * this.rules.eventPool.length)
        ]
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
      this.players.find((p) => p.role === "guard")!.saves++;
      this.secrets.push(
        "Nacht " + this.night + " · Schutz für " + this.name(id),
      );
      return;
    }
    if (this.find(id).role === "knight" && !this.armourBroken) {
      this.armourBroken = true;
      this.find(id).notes.push(
        "Deine Rüstung hat den Angriff abgewehrt und ist zerbrochen.",
      );
      this.secrets.push(
        "Nacht " + this.night + " · Rüstung rettet " + this.name(id),
      );
      return;
    }
    if (this.target("convert") === id && this.find(id).role === "villager") {
      this.converted = id;
      this.used.add("convert");
    } else this.victim = id;
    this.hunters = [...this.actions]
      .filter(([, a]) => a.ids[0] === id)
      .map(([actor]) => actor);
  }
  private hunters: string[] = [];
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
      this.players.find((p) => p.role === "witch")!.saves++;
      this.used.add("heal");
      this.secrets.push(
        "Nacht " + this.night + " · Geheilt · " + this.name(heal),
      );
    }
    if (!heal && (this.victim || this.converted))
      for (const id of this.hunters) this.find(id).attacks++;
    if (poison) {
      this.used.add("poison");
      this.secrets.push(
        "Nacht " + this.night + " · Vergiftet · " + this.name(poison),
      );
    }
    if (this.converted) {
      const p = this.find(this.converted);
      p.role = "wolf";
      p.notes.push("Du wurdest verwandelt. Du spielst jetzt für das Rudel.");
      this.secrets.push("Nacht " + this.night + " · Verwandelt · " + p.name);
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
    const ballots = votes.map(([, a]) => a.ids[0]);
    const marked =
      this.phase === "vote" && this.mark && this.find(this.mark).alive
        ? this.mark
        : undefined;
    if (marked) ballots.push(marked);
    const { ranked, top } = leaders(ballots);
    this.tally = ranked.map(([id, n]) => this.name(id) + " · " + n);
    if (marked) this.tally.push("Rabenstimme für " + this.name(marked));
    for (const [id, n] of ranked) this.find(id).accused += n;
    this.council.ballots = [];
    if (this.rules.open && this.event !== "Geheime Wahl") {
      this.council.ballots = votes.map(([id, a]) => ({ id, target: a.ids[0] }));
      for (const [id, a] of votes)
        if (!isWolf(this.find(a.ids[0]).role)) this.find(id).suspicions++;
        else this.find(id).correct++;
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
    for (const p of this.living)
      if (isWolf(p.role) && !(top.length === 1 && top[0] === p.id)) p.escaped++;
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
    if (winner !== "Abgebrochen") {
      const scores = this.players
        .filter((p) => this.won(p.role))
        .map((p) => ({
          p,
          points:
            2 * p.hits +
            2 * p.saves +
            2 * p.attacks +
            p.correct +
            Number(p.alive),
        }));
      const best = Math.max(...scores.map((s) => s.points));
      if (best > 0 || winner === "Der Narr")
        this.mvp = scores
          .filter((s) => s.points === best)
          .map((s) => s.p.name)
          .join(", ");
      for (const [key, title] of [
        ["hits", "Bester Ermittler"],
        ["attacks", "Erfolgreichster Werwolf"],
        ["escaped", "Größter Lügner · überstandene Wahlen als Wolf"],
        ["accused", "Unschuldigster Verdächtiger · Stimmen gegen das Dorf"],
        ["saves", "Lebensretter"],
        ["suspicions", "Häufigste falsche Verdächtigungen bei offenen Wahlen"],
      ] as const) {
        const candidates = this.players.filter(
          (p) => key !== "accused" || (!isWolf(p.role) && p.role !== "fool"),
        );
        const max = Math.max(...candidates.map((p) => p[key]));
        if (max > 0)
          this.awards.push(
            title +
              " · " +
              candidates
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
          "Überlebenskünstler · " + this.living.map((p) => p.name).join(", "),
        );
    }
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
  private won(role: Role) {
    return (
      this.winner ===
      (role === "fool" ? "Der Narr" : isWolf(role) ? "Das Rudel" : "Das Dorf")
    );
  }
  record(now: number): RecordView {
    if (this.phase !== "end" || !this.winner || this.winner === "Abgebrochen")
      throw Error("PHASE");
    return {
      winner: this.winner,
      date: new Date(now).toISOString(),
      duration: Math.max(0, Math.round((now - this.startedAt) / 1000)),
      players: this.players.length,
      nights: this.night,
      mode: this.rules.mode,
      awards: [...this.awards],
      log: [...this.history],
      mvp: this.mvp,
      ...(this.solo ? { solo: true } : {}),
      roster: this.players.map(({ name, role, alive, bot }) => ({
        ...(bot ? { bot } : {}),
        name,
        role,
        alive,
        won: this.won(role),
      })),
    };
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
      this.solo
        ? "Wer muss das Dorf verlassen?"
        : this.rules.director
          ? "Wählt, wer das Dorf verlassen muss."
          : "Wählt auf eurem Handy, wer das Dorf verlassen muss.",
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
        this.mark = this.target("mark");
        this.protectedId = this.target("protect");
        return this.hunt(now);
      case "hunt":
        if (this.players.some((p) => p.bot)) this.playBots(true);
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
    if (
      !this.has("seer") &&
      !this.has("guard") &&
      !this.has("raven") &&
      !this.has("medium")
    )
      return this.hunt(now);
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
