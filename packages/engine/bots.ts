import type {
  Action,
  Choice,
  Option,
  Person,
  Speech,
  Statement,
} from "../shared";

type Seat = Pick<Person, "id" | "name" | "alive" | "bot">;
type Ballot = { id: string; target: string };

// Knowledge is scoped to one game. Only public votes, public discussion,
// a bot's own visions and its known partners influence its suspicions.
export class BotCouncil {
  debate: Statement[] = [];
  speakers = new Set<string>();
  ballots: Ballot[] = [];
  private suspicion = new Map<string, number>();
  private observations = new Map<string, Map<string, boolean>>();
  private plans = new Map<string, string>();
  private claims = new Set<string>();
  constructor(private random: () => number) {}
  private pick<T>(list: T[]) {
    return list[Math.floor(this.random() * list.length)];
  }
  observe(id: string, target: string, wolf: boolean) {
    const memory = this.observations.get(id) ?? new Map<string, boolean>();
    memory.set(target, wolf);
    this.observations.set(id, memory);
  }
  private adjust(id: string, n: number) {
    this.suspicion.set(id, (this.suspicion.get(id) ?? 0) + n);
  }
  private suspect(id: string, targets: string[], friends: string[]) {
    let best = -Infinity,
      chosen = targets[0];
    const memory = this.observations.get(id);
    for (const target of targets) {
      let score = this.random() * 3 + (this.suspicion.get(target) ?? 0);
      if (this.plans.get(id) === target) score += 1.2;
      if (memory?.has(target)) score += memory.get(target) ? 9 : -7;
      if (friends.includes(target)) score -= 10;
      if (score > best) {
        best = score;
        chosen = target;
      }
    }
    return chosen;
  }
  discuss(
    people: Seat[],
    friends: (id: string) => string[],
    wolf: (id: string) => boolean,
  ) {
    this.debate = [];
    this.speakers.clear();
    this.plans.clear();
    this.claims.clear();
    const living = people.filter((p) => p.alive);
    const name = (id: string) => people.find((p) => p.id === id)!.name;
    for (const [id, n] of this.suspicion)
      this.suspicion.set(id, Math.max(-1, Math.min(1.3, n * 0.42)));
    const candidates = living
      .filter((p) => p.bot)
      .map(({ id }) => {
        const target = this.suspect(
          id,
          living.filter((p) => p.id !== id).map((p) => p.id),
          friends(id),
        );
        this.plans.set(id, target);
        const vision =
          this.observations.get(id)?.get(target) ||
          (wolf(id) && this.random() < 0.22);
        const previous = this.ballots.find((b) => b.id === target);
        return {
          id,
          target,
          vision,
          previous,
          rank: this.random() + (vision ? 2 : previous ? 0.35 : 0),
        };
      });
    const remarks = [
      (n: string) => `Ich traue ${n} nicht. Wer noch?`,
      (n: string) => `Wer kann für ${n} bürgen?`,
      (n: string) => `Ich würde gegen ${n} stimmen.`,
      (n: string) => `Verdächtig still hier, ${n} …`,
    ];
    for (const { id, target, vision, previous } of candidates
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 3)) {
      const n = name(target);
      let text: string;
      if (vision) {
        text = `Ich bin Seher. ${n} ist ein Wolf!`;
        this.claims.add(id);
      } else if (previous) {
        text =
          previous.target === id
            ? `${n} wollte mich bei der letzten Wahl loswerden. Warum?`
            : `Warum hast du gegen ${name(previous.target)} gestimmt, ${n}?`;
      } else
        text = remarks.splice(Math.floor(this.random() * remarks.length), 1)[0](
          n,
        );
      this.debate.push({ id, text });
      this.adjust(target, vision ? 1.5 : 0.45);
    }
  }
  speak(people: Seat[], id: string, { target, kind }: Speech) {
    const sender = people.find((p) => p.id === id);
    const other = people.find((p) => p.id === target);
    if (
      !sender?.alive ||
      sender.bot ||
      !other?.alive ||
      target === id ||
      this.speakers.has(id)
    )
      throw Error("UNGÜLTIGE_AKTION");
    this.speakers.add(id);
    const n = other.name;
    const text = {
      accuse: `${n} steckt mit dem Rudel unter einer Decke!`,
      defend: `Ich vertraue ${n}. Lasst ${n} in Ruhe.`,
      vision: `Ich bin Seher. ${n} ist ein Wolf!`,
    }[kind];
    this.debate.push({ id, text });
    const convinced =
      this.random() < (kind === "vision" && this.claims.size ? 0.42 : 0.72);
    if (kind === "vision") {
      this.claims.add(id);
      if (!convinced) this.adjust(id, 1.25);
    }
    this.adjust(
      target,
      (kind === "defend" ? -1 : 1) *
        (convinced ? (kind === "vision" ? 2.45 : 1.7) : 0.55),
    );
    const listener = this.pick(
      people.filter((p) => p.alive && p.bot && p.id !== target),
    );
    if (listener)
      this.debate.push({
        id: listener.id,
        text: convinced
          ? `${sender.name} hat mich überzeugt.`
          : `Warum sollten wir dir glauben, ${sender.name}?`,
      });
  }
  decide(
    id: string,
    options: Option[],
    turn: number,
    night: number,
    friends: string[],
    prey?: string,
    solo?: string,
  ): Action {
    const first = options[0],
      targets = first.targets;
    const option = (kind: Choice) => options.find((o) => o.kind === kind);
    const act = (kind: Choice, ...ids: string[]) => ({ turn, kind, ids });
    switch (first.kind) {
      case "ready":
        return act("ready");
      case "pair": {
        const a = this.pick(targets);
        return act("pair", a, this.pick(targets.filter((x) => x !== a)));
      }
      case "inspect": {
        const fresh = targets.filter((t) => !this.observations.get(id)?.has(t));
        return act("inspect", this.pick(fresh.length ? fresh : targets));
      }
      case "protect":
      case "consult":
        return act(first.kind, this.pick(targets));
      case "bite": {
        const viable = targets.filter(
          (t) => !friends.includes(t) && !(night === 1 && t === solo),
        );
        const seers = viable.filter((t) => this.claims.has(t));
        const chosen =
          prey ??
          this.pick(
            seers.length && this.random() < 0.7
              ? seers
              : viable.length
                ? viable
                : targets,
          );
        return act(
          option("convert") && this.random() < 0.45 ? "convert" : "bite",
          chosen,
        );
      }
      case "heal":
      case "poison": {
        const heal = option("heal"),
          poison = option("poison");
        if (
          heal &&
          (heal.targets[0] === id ||
            friends.includes(heal.targets[0]) ||
            this.random() < 0.52)
        )
          return act("heal", heal.targets[0]);
        if (poison && night > 1 && this.random() < 0.26)
          return act("poison", this.suspect(id, poison.targets, friends));
        return act("skip");
      }
      case "shoot":
      case "mark":
      case "vote": {
        const target = this.suspect(id, targets, friends);
        return friends.includes(target) ? act("skip") : act(first.kind, target);
      }
      default:
        return act("skip");
    }
  }
}
