import { chromium, webkit } from "playwright-core";
import { spawn } from "node:child_process";
import { io } from "socket.io-client";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
const tmp = await mkdtemp(join(tmpdir(), "rudel-bots-"));
const server = spawn(process.execPath, [resolve("dist/server.cjs")], {
  cwd: tmp,
  env: { ...process.env, PORT: "0" },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  const [out] = await once(server.stdout, "data");
  const url = out.toString().match(/http:\/\/127\.0\.0\.1:\d+\/host#\w+/)[0],
    base = new URL(url).origin;
  browser =
    process.env.CHANNEL === "webkit"
      ? await webkit.launch()
      : await chromium.launch({ channel: process.env.CHANNEL || "chrome" });
  const errors = [];
  async function page(url, width = 1366) {
    const p = await browser.newPage({
      viewport: { width, height: 820 },
      isMobile: width < 600,
      hasTouch: width < 600,
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(5500);
    p.on("pageerror", (err) => {
      errors.push(err.message);
      console.error(err.message);
    });
    await p.goto(url);
    return p;
  }
  async function snap(p, name) {
    await p.evaluate(() => document.fonts.ready);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
    if (process.env.SHOTS)
      await p.screenshot({
        path: join(process.env.SHOTS, "bots-" + name + ".png"),
        fullPage: true,
      });
  }
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).click();
  const pc = await page(url);
  await click(pc, "Alleine spielen");
  await click(pc, "Seher");
  await snap(pc, "setup");
  await click(pc, "Solorunde starten");
  await click(pc, "Nacht beginnen");
  await pc.locator('[data-phase="watch"]').waitFor();
  await pc.reload();
  await pc.locator('[data-phase="watch"]').waitFor();
  await snap(pc, "seer");
  const play = pc.locator(".soloPlay");
  for (let i = 0; i < 80; i++) {
    if (!(await play.count())) break;
    const phase = await play.getAttribute("data-phase");
    const turn = await play.getAttribute("data-turn");
    if (phase === "talk" && (await play.locator("select").count())) {
      await play.locator("select").selectOption({ index: 1 });
      await snap(pc, "debate");
      await click(pc, "Als Seher anklagen");
      await play.locator("select").waitFor({ state: "detached" });
    }
    if (await play.locator(".choices button").count())
      await play.locator(".choices button").first().click();
    await play.locator("button.primary").click();
    await pc.waitForFunction((old) => {
      const el = document.querySelector(".soloPlay");
      return (
        (el && el.dataset.turn !== old) ||
        document.querySelector(".roster .portrait")
      );
    }, turn);
  }
  await click(pc, "Zurück zum Hauptmenü");
  await click(pc, "Lobby öffnen");
  await click(pc, "Manuell");
  await click(pc, "Handy koppeln");
  await pc.getByAltText("Privater QR-Code für die Spielleitung").waitFor();
  const observer = io(base, { auth: { key: new URL(url).hash.slice(1) } });
  const [panel] = await once(observer, "admin");
  observer.disconnect();
  const host = await page(base + "/leitung#" + panel.phone.invite, 360);
  const phone = await page(base, 360);
  await phone.locator("input").fill("Gast");
  await click(phone, "Dorf beitreten");
  await phone.getByText("Du bist dabei!").waitFor();
  await host.getByLabel("Name am Tisch").fill("Alex");
  await click(host, "Hinzufügen");
  await host.locator(".roster").getByText("Alex", { exact: false }).waitFor();
  await click(host, "+ Bot");
  await host.locator(".roster .person").nth(2).waitFor();
  await host.getByLabel("Zielgröße des Dorfs").selectOption("6");
  await click(host, "Auffüllen");
  await host.locator(".roster .person").nth(5).waitFor();
  await snap(host, "mobile");
  await snap(pc, "lobby");
  await click(host, "Rollen selbst zuteilen");
  for (const [i, role] of [
    "wolf",
    "villager",
    "wolf",
    "seer",
    "villager",
    "villager",
  ].entries())
    await host.locator(".assign select").nth(i).selectOption(role);
  await click(host, "Mit dieser Zuteilung starten");
  await click(phone, "Geheime Karte öffnen");
  await click(phone, "Rolle verstanden");
  async function next(title) {
    await click(host, "Nächste Phase");
    if (title === "Die Nacht bricht an") await click(host, "Trotzdem weiter");
    await host.getByRole("heading", { name: title, exact: true }).waitFor();
  }
  await next("Die Nacht bricht an");
  await next("Nachtwache");
  await next("Das Rudel erwacht");
  await click(phone, "Geheime Karte öffnen");
  await phone.locator(".choices button").first().click();
  await click(phone, "Auswahl bestätigen");
  await phone.getByText(/Bestätigt/).waitFor();
  await next("Morgengrauen");
  await next("Dorfversammlung");
  await phone.locator(".opinions select").waitFor();
  await snap(phone, "council");
  await click(phone, "Verteidigen");
  await host
    .locator(".council")
    .getByText(/Ich vertraue/)
    .waitFor();
  await next("Abstimmung");
  await phone.locator(".choices button").first().click();
  await click(phone, "Auswahl bestätigen");
  await phone.getByText(/Bestätigt/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Solo complete, private reload, remote fill, mixed hunt, debate and ballot OK",
  );
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const closed = once(server, "close");
    server.kill();
    await closed;
  }
  await rm(tmp, { recursive: true, force: true, maxRetries: 4 });
}
