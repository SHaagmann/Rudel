import { extras, type Role, type Rules } from "../shared";

export function shuffle<T>(input: T[], random: () => number) {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function wolfCount(r: Rules, n: number) {
  return (
    r.wolves ||
    (r.mode === "Expertenmodus"
      ? Math.round(n / 5)
      : n < 10
        ? 1
        : n < 18
          ? 2
          : 3)
  );
}
export function deck(r: Rules, n: number, random: () => number): Role[] {
  if (n < 5 || n > 20) throw Error("SPIELERZAHL");
  const count = wolfCount(r, n);
  if (count * 2 >= n) throw Error("ZU_VIELE_WÖLFE");
  let selected = r.extra;
  if (r.mode === "Expertenmodus")
    selected = extras.slice(0, Math.min(extras.length, n - 4));
  if (r.mode === "Chaos")
    selected = shuffle([...extras], random).slice(
      0,
      Math.min(n - count - 1, Math.ceil(n / 2)),
    );
  const list: Role[] = Array(count).fill("wolf");
  for (const role of selected) {
    if (role === "alpha") list[0] = "alpha";
    else list.push(role);
  }
  if (list.length > n || (list.includes("alpha") && list.length === n))
    throw Error("ZU_VIELE_ROLLEN");
  while (list.length < n) list.push("villager");
  return shuffle(list, random);
}
