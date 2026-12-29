import { chromium } from "playwright-core";
import { io } from "socket.io-client";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
const tmp = await mkdtemp(join(tmpdir(), "rudel-director-"));
const server = spawn(process.execPath, [resolve("dist/server.cjs")], {
  cwd: tmp,
  env: { ...process.env, PORT: "0" },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser;
try {
  const [buf] = await once(server.stdout, "data");
  const url = buf.toString().match(/http:\/\/127\.0\.0\.1:\d+\/host#\w+/)[0],
    base = new URL(url).origin;
  browser = await chromium.launch({ channel: "chrome" });
  let host = await browser.newPage({
    viewport: { width: 1440, height: 940 },
  });
  const screen = await browser.newPage();
  const errors = [];
  for (const p of [host, screen]) {
    p.setDefaultTimeout(5000);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
  }
  await host.goto(url);
  await screen.goto(base + "/screen");
  const click = (t) =>
    host.getByRole("button", { name: t, exact: true }).click();
  const shot = async (n) => {
    if (process.env.SHOTS)
      await host.screenshot({
        path: join(process.env.SHOTS, n + ".png"),
        fullPage: true,
      });
  };
  await click("Spielregeln");
  await host.getByText("Regelvorlagen", { exact: false }).click();
  await host.getByLabel("Vorlagenname").fill("Dorfabend");
  await click("Speichern");
  await host.getByText("Dorfabend laden").waitFor();
  await host.getByLabel("Kulisse").selectOption("Nebelklippen");
  await click("Übernehmen");
  await click("Lobby öffnen");
  await click("Manuell");
  const pc = host;
  if (process.env.MOBILE_DIRECTOR) {
    await click("Handy koppeln");
    await pc.getByAltText("Privater QR-Code für die Spielleitung").waitFor();
    const observer = io(base, { auth: { key: new URL(url).hash.slice(1) } });
    const [panel] = await once(observer, "admin");
    observer.disconnect();
    assert.ok(panel.phone.invite);
    const join = await pc.locator(".lobby .qr .gold").innerText();
    host = await browser.newPage({
      viewport: { width: 360, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    host.on("pageerror", (err) => errors.push(err.message));
    host.setDefaultTimeout(6000);
    await host.goto(join + "/leitung#" + panel.phone.invite);
    await pc.getByText("Handy verbunden").waitFor();
    await host.locator(".phoneHost").waitFor();
    assert.equal(new URL(host.url()).hash, "");
    await host.reload();
    await host.locator(".phoneHost").waitFor();
  }
  for (const name of ["Fynn", "Sara", "Hannes", "Britta", "Lynn"]) {
    await host.getByLabel("Name am Tisch").fill(name);
    await click("Hinzufügen");
    await host.locator(".roster").getByText(name, { exact: false }).waitFor();
  }
  await click("Rollen selbst zuteilen");
  for (const [i, role] of [
    "wolf",
    "seer",
    "villager",
    "villager",
    "villager",
  ].entries())
    await host.locator(".assign select").nth(i).selectOption(role);
  await shot("deal");
  await click("Mit dieser Zuteilung starten");
  await click("Rollen einblenden");
  async function next(title, skip = false) {
    await click("Nächste Phase");
    if (skip) await click("Trotzdem weiter");
    await host
      .locator(".director h2")
      .getByText(title, { exact: true })
      .waitFor();
  }
  await next("Die Nacht bricht an", true);
  await next("Nachtwache");
  await host.getByLabel("Öffentliche Ansage").fill("Schließt die Augen.");
  await click("Ansage zeigen");
  await screen.getByText("Schließt die Augen.", { exact: true }).waitFor();
  await shot("director");
  assert.ok(
    await host.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const select = async (name) => {
    await host.locator(".choices button").filter({ hasText: name }).click();
    await click("Auswahl bestätigen");
  };
  await select("Fynn");
  await host.locator(".members button").filter({ hasText: "Sara" }).click();
  await host.getByText(/Fynn gehört zum Rudel/).waitFor();
  assert.equal(await screen.getByText(/Fynn gehört zum Rudel/).count(), 0);
  await next("Das Rudel erwacht");
  await select("Hannes");
  await next("Morgengrauen");
  await next("Dorfversammlung");
  await next("Abstimmung");
  await host.locator(".members button").filter({ hasText: "Sara" }).click();
  await select("Fynn");
  await next("Das Urteil", true);
  await click("Nächste Phase");
  await screen.getByText("Das Dorf gewinnt!").waitFor();
  await click("Revanche in der Lobby");
  if (pc !== host) {
    await pc.getByText("Lobby", { exact: true }).waitFor();
    await pc.getByRole("button", { name: "Handy trennen" }).click();
    await host.getByText("Private Steuerung", { exact: true }).waitFor();
    host = pc;
  }
  await click("Zum Hauptmenü");
  await click("Chronik (1)");
  await host.getByText("Statistik nach Namen").waitFor();
  await shot("archive");
  assert.deepEqual(errors, []);
  console.log(
    "Manuelle Spielleitung mit fünf Tischplätzen, Rollenwahl, Ansage, Aktionen, Abstimmung und Chronik bestanden",
  );
} finally {
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
  await rm(tmp, { recursive: true, force: true, maxRetries: 3 });
}
