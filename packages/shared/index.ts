import { z } from "zod";
export const roles = {
  villager: [
    "Dorfbewohner",
    "Finde die Wölfe im Gespräch und stimme gegen sie.",
  ],
  wolf: [
    "Werwolf",
    "Wähle mit dem Rudel ein Opfer. Ihr gewinnt, wenn ihr mindestens so viele seid wie alle anderen zusammen.",
  ],
  seer: [
    "Seher",
    "Prüfe jede Nacht eine Person. Nur du erfährst, ob sie zum Rudel gehört.",
  ],
  witch: [
    "Hexe",
    "Du kannst das Opfer einmal retten und einmal eine andere Person vergiften. Pro Nacht hast du eine Aktion.",
  ],
  hunter: [
    "Jäger",
    "Wenn du ausscheidest, kannst du eine weitere Person mitnehmen.",
  ],
  guard: [
    "Beschützer",
    "Schütze jede Nacht eine Person vor dem Rudel. Du darfst dich selbst wählen.",
  ],
  cupid: [
    "Amor",
    "Verbinde in der ersten Nacht zwei Herzen. Scheidet eines aus, folgt ihm das andere.",
  ],
  alpha: [
    "Alpha-Werwolf",
    "Stimme mit dem Rudel ab. Verwandle das gewählte Opfer anstelle des Angriffs, sofern es Dorfbewohner ist.",
  ],
  fool: [
    "Narr",
    "Gewinne allein, wenn dich das Dorf hinauswählt. Sonst verlierst du.",
  ],
  raven: [
    "Rabe",
    "Markiere nachts eine andere Person. Sie erhält bei der ersten Wahl am nächsten Tag eine zusätzliche Stimme.",
  ],
  medium: [
    "Medium",
    "Erfahre nachts die Rolle einer ausgeschiedenen Person. Nur du siehst die Antwort.",
  ],
  knight: [
    "Ritter",
    "Deine Rüstung wehrt den ersten ungeschützten Rudelangriff ab. Gegen Gift schützt sie nicht.",
  ],
} as const;
export type Role = keyof typeof roles;
export const extras = [
  "seer",
  "witch",
  "guard",
  "hunter",
  "cupid",
  "alpha",
  "fool",
  "raven",
  "medium",
  "knight",
] as const;
export type Extra = (typeof extras)[number];
export const isWolf = (role: Role) => role === "wolf" || role === "alpha";
export const modes = [
  "Klassisch",
  "Schnellrunde",
  "Expertenmodus",
  "Chaos",
  "Eigene Regeln",
] as const;
export const events = [
  "Blutmond",
  "Stummes Dorf",
  "Amnestie",
  "Geheime Wahl",
  "Letzte Worte",
] as const;
export type EventName = (typeof events)[number];
export const rulesSchema = z.strictObject({
  mode: z.enum(modes),
  wolves: z.number().int().min(0).max(9),
  extra: z
    .array(z.enum(extras))
    .max(extras.length)
    .refine((a) => new Set(a).size === a.length),
  discussion: z.number().int().min(30).max(300),
  vote: z.number().int().min(15).max(90),
  night: z.number().int().min(10).max(120),
  manual: z.boolean(),
  director: z.boolean(),
  autoPause: z.boolean(),
  theme: z.enum(["Wolfswald", "Nebelklippen"]),
  musicTheme: z.enum(["Wolfswald", "Nebelklippen"]),
  eventPool: z
    .array(z.enum(events))
    .min(1)
    .max(events.length)
    .refine((a) => a.length === new Set(a).size),
  reveal: z.boolean(),
  open: z.boolean(),
  runoff: z.boolean(),
  peace: z.boolean(),
  lastWords: z.boolean(),
  random: z.boolean(),
  alphaRepeat: z.boolean(),
  music: z.number().int().min(0).max(100),
  fx: z.number().int().min(0).max(100),
  speech: z.number().int().min(0).max(100),
  captions: z.boolean(),
});
export type Rules = z.infer<typeof rulesSchema>;
export function preset(mode: Rules["mode"] = "Klassisch"): Rules {
  const fast = mode === "Schnellrunde";
  return {
    mode,
    wolves: 0,
    extra: ["seer"],
    discussion: fast ? 45 : 120,
    vote: fast ? 15 : 30,
    night: fast ? 15 : 30,
    manual: false,
    director: false,
    autoPause: false,
    theme: "Wolfswald",
    musicTheme: "Wolfswald",
    eventPool: [...events],
    reveal: false,
    open: false,
    runoff: true,
    peace: false,
    lastWords: false,
    random: mode === "Chaos",
    alphaRepeat: false,
    music: 18,
    fx: 55,
    speech: 85,
    captions: true,
  };
}
export const phases = {
  lobby: "Dorfplatz",
  cards: "Rollenverteilung",
  dusk: "Die Nacht bricht an",
  pair: "Amor erwacht",
  watch: "Nachtwache",
  hunt: "Das Rudel erwacht",
  potion: "Die Hexe erwacht",
  dawn: "Morgengrauen",
  talk: "Dorfversammlung",
  vote: "Abstimmung",
  runoff: "Stichwahl",
  verdict: "Das Urteil",
  shot: "Letzter Schuss",
  end: "Die Auflösung",
};
export type Phase = keyof typeof phases;
export const avatars = [
  "Hirsch",
  "Fuchs",
  "Eule",
  "Hase",
  "Bär",
  "Rabe",
  "Katze",
  "Dachs",
  "Igel",
  "Maus",
  "Frosch",
  "Fledermaus",
  "Schmetterling",
  "Biene",
  "Schlange",
  "Fisch",
];
const target = z.string().max(64);
export const choice = z.enum([
  "ready",
  "protect",
  "mark",
  "consult",
  "inspect",
  "pair",
  "bite",
  "convert",
  "heal",
  "poison",
  "shoot",
  "vote",
  "skip",
]);
export type Choice = z.infer<typeof choice>;
export const actionSchema = z.strictObject({
  turn: z.number().int(),
  kind: choice,
  ids: z.array(target).max(2),
});
export type Action = z.infer<typeof actionSchema>;
export const joinSchema = z.strictObject({
  name: z
    .string()
    .normalize()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[\p{L}\p{M}\p{N} ._'’\-]+$/u)
    .refine((s) => /[\p{L}\p{N}]/u.test(s)),
  avatar: z
    .number()
    .int()
    .min(0)
    .max(avatars.length - 1),
});
export const speechSchema = z.strictObject({
  turn: z.number().int(),
  kind: z.enum(["accuse", "defend", "vision"]),
  target,
});
export type Speech = z.infer<typeof speechSchema>;
export type Statement = { id: string; text: string };
export const hostSchema = z.discriminatedUnion("cmd", [
  z.strictObject({ cmd: z.literal("addBot") }),
  z.strictObject({
    cmd: z.literal("bots"),
    total: z.number().int().min(0).max(20),
  }),
  z.strictObject({
    cmd: z.literal("solo"),
    turn: z.number().int(),
    role: z.enum(Object.keys(roles) as [Role, ...Role[]]).optional(),
  }),
  z.strictObject({ cmd: z.literal("soloAct"), action: actionSchema }),
  z.strictObject({ cmd: z.literal("speak"), id: target, speech: speechSchema }),
  z.strictObject({ cmd: z.literal("finishSolo"), turn: z.number().int() }),
  z.strictObject({ cmd: z.enum(["pairPhone", "unpairPhone"]) }),
  z.strictObject({ cmd: z.literal("seat"), ...joinSchema.shape }),
  z.strictObject({ cmd: z.literal("play"), id: target, action: actionSchema }),
  z.strictObject({
    cmd: z.literal("deal"),
    turn: z.number().int(),
    cards: z
      .array(
        z.strictObject({
          id: target,
          role: z.enum(Object.keys(roles) as [Role, ...Role[]]),
        }),
      )
      .min(5)
      .max(20),
  }),
  z.strictObject({
    cmd: z.literal("announce"),
    turn: z.number().int(),
    text: z.string().trim().max(160),
  }),
  z.strictObject({ cmd: z.literal("extend"), turn: z.number().int() }),
  z.strictObject({ cmd: z.literal("clearHistory") }),
  z.strictObject({
    cmd: z.literal("savePreset"),
    name: z.string().trim().min(1).max(36),
    rules: rulesSchema,
  }),
  z.strictObject({
    cmd: z.literal("deletePreset"),
    name: z.string().trim().min(1).max(36),
  }),
  z.strictObject({
    cmd: z.enum(["start", "pause", "resume", "next", "stop", "reset"]),
    turn: z.number().int(),
  }),
  z.strictObject({ cmd: z.literal("configure"), rules: rulesSchema }),
  z.strictObject({ cmd: z.literal("kick"), id: target }),
  z.strictObject({ cmd: z.literal("address"), url: z.string().max(200) }),
]);
export type Command = z.infer<typeof hostSchema>;
export type Person = {
  id: string;
  name: string;
  avatar: number;
  alive: boolean;
  online: boolean;
  table?: boolean;
  bot?: boolean;
  ready: boolean;
  role?: Role;
};
export type Option = { kind: Choice; targets: string[]; count: number };
export type PrivateView = {
  turn: number;
  id: string;
  role?: Role;
  notes: string[];
  pack: string[];
  options: Option[];
  sent?: string;
};
export type PublicView = {
  debate?: Statement[];
  speakers?: string[];
  announcement?: string;
  mvp?: string;
  phase: Phase;
  turn: number;
  night: number;
  paused: boolean;
  left: number;
  people: Person[];
  rules: Rules;
  join: string;
  message: string;
  event?: EventName;
  winner?: string;
  history: string[];
  awards: string[];
  tally: string[];
};
export type RecordView = {
  mode?: Rules["mode"];
  mvp?: string;
  duration?: number;
  log?: string[];
  roster?: {
    name: string;
    role: Role;
    alive: boolean;
    won: boolean;
    bot?: boolean;
  }[];
  solo?: boolean;
  date: string;
  winner: string;
  nights: number;
  players: number;
  awards: string[];
};
export type DirectorView = {
  members: (PrivateView & { kind?: Choice })[];
  lovers: string[];
  spent: Choice[];
  victim?: string;
  protected?: string;
  mark?: string;
};
export type Profile = { name: string; rules: Rules };
export type AdminView = {
  solo?: PrivateView;
  phone?: {
    connected: boolean;
    paired: boolean;
    invite?: string;
    expires?: number;
  };
  addresses: string[];
  history: RecordView[];
  profiles: Profile[];
  director?: DirectorView;
  storageError?: boolean;
};
export type Reply = { error?: string; token?: string };
export type Ack = (result: Reply) => void;
export interface ClientEvents {
  speak: (request: Speech, ack: Ack) => void;
  join: (request: z.infer<typeof joinSchema>, ack: Ack) => void;
  act: (request: Action, ack: Ack) => void;
  control: (request: Command, ack: Ack) => void;
}
export interface ServerEvents {
  paired: (token: string) => void;
  state: (state: PublicView) => void;
  personal: (state: PrivateView) => void;
  admin: (data: AdminView) => void;
  revoked: (reason: string) => void;
}
