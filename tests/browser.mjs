import { chromium, webkit, devices } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { strict as assert } from "node:assert";
import { mkdtemp, rm } from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
const tmp = await mkdtemp(join(tmpdir(), "rudel-test-"));
const server = spawn(process.execPath, [resolve("dist/server.cjs")], {
  cwd: tmp,
  env: { ...process.env, PORT: "0" },
  stdio: ["ignore", "pipe", "inherit"],
});
let browser, phone, androidBrowser;
try {
  const output = await Promise.race([
    once(server.stdout, "data").then(([buf]) => buf.toString()),
    once(server, "exit").then(() => {
      throw Error("Server beendet");
    }),
  ]);
  const url = output.match(/http:\/\/127\.0\.0\.1:\d+\/host#\w+/)[0],
    base = new URL(url).origin;
  const apple = process.env.CHANNEL === "webkit";
  browser = apple
    ? await webkit.launch()
    : await chromium.launch({
        channel: process.env.CHANNEL || "chrome",
        headless: true,
      });
  const failures = [];
  let joinUrl = base;
  async function page(path, w = 1366, h = 830) {
    const mobile = w < 600;
    const p =
      mobile && androidBrowser
        ? androidBrowser
        : await browser.newPage({
            ...(mobile
              ? apple
                ? devices["iPhone 13"]
                : devices["Pixel 5"]
              : {}),
            viewport: { width: w, height: h },
          });
    if (mobile && androidBrowser) androidBrowser = undefined;
    p.setDefaultTimeout(7500);
    p.on("pageerror", (err) => failures.push(err.message));
    p.on("request", (r) => {
      if (
        ![base, joinUrl].includes(new URL(r.url()).origin) &&
        !r.url().startsWith("data:")
      )
        failures.push("Extern " + r.url());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) failures.push(r.status() + " " + r.url());
    });
    if (mobile && process.env.TEST_BUZZ)
      await p.addInitScript(() => {
        window.pulses = [];
        navigator.vibrate = (v) => {
          if (v) window.pulses.push(v);
          return true;
        };
      });
    await p.goto(path);
    return p;
  }
  const snap = async (p, name) => {
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => {})),
      );
    });
    if (process.env.SHOTS)
      await p.screenshot({
        path: join(process.env.SHOTS, name + ".png"),
        fullPage: true,
      });
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
      name,
    );
  };
  const host = await page(url),
    screen = await page(base + "/screen");
  const click = (p, t) =>
    p.getByRole("button", { name: t, exact: true }).click();
  await host.getByText("Lobby öffnen").waitFor();
  await snap(host, "menu");
  await click(host, "Lobby öffnen");
  await host.locator("img").waitFor();
  joinUrl = await host.locator(".qr .gold").innerText();
  assert.equal(new URL(joinUrl).port, new URL(base).port);
  console.log(
    joinUrl === base ? "Loopback-Test" : "Test über die LAN-Adresse der Lobby",
  );
  if (process.env.RUDEL_WEBVIEW_PORT) {
    phone = await chromium.connectOverCDP(
      "http://127.0.0.1:" + Number(process.env.RUDEL_WEBVIEW_PORT),
      { timeout: 10000 },
    );
    androidBrowser = phone.contexts()[0].pages()[0];
    assert.ok(androidBrowser);
    console.log("Android-WebView verbunden");
  }
  const players = [];
  for (const name of ["Iris", "Jana", "Leo", "Mara", "Piet"]) {
    const p = await page(joinUrl, 375, 780);
    players.push(p);
    if (process.env.TEST_BUZZ && name === "Iris") {
      await click(p, "Vibration an");
      await p.reload();
      await click(p, "Vibration aus");
      await click(p, "Testen");
      assert.equal(await p.evaluate(() => window.pulses.length), 2);
      await p.evaluate(() => (window.pulses = []));
    }
    await p.locator("input").fill(name);
    if (name === "Iris") await snap(p, "join");
    await click(
      p,
      ["Hirsch", "Fuchs", "Eule", "Hase", "Bär"][players.length - 1],
    );
    await click(p, "Dorf beitreten");
    await p.getByText("Du bist dabei!").waitFor();
  }
  await screen.getByText("Piet").waitFor();
  await snap(host, "host");
  await snap(screen, "screen");
  await click(host, "Runde starten");
  let wolf,
    seer,
    others = [];
  for (const p of players) {
    await p.getByText("Du bist dran").waitFor();
    if (process.env.TEST_BUZZ)
      assert.equal(await p.evaluate(() => window.pulses.length), 1);
    await click(p, "Geheime Karte öffnen");
    const role = await p.locator("h2").innerText(),
      name = await p.locator(".row b").innerText();
    if (role === "Werwolf") wolf = p;
    else if (role === "Seher") {
      seer = p;
      await snap(p, "seer");
    } else others.push(p);
    p.nickname = name.split(" ").at(-1);
    await click(p, "Rolle verstanden");
  }
  assert.ok(seer && wolf && others.length === 3);
  await screen.getByText("Die Nacht bricht an", { exact: true }).waitFor();
  const next = () => click(host, "Nächste Phase");
  await next();
  await seer.getByText("Nachtwache", { exact: true }).waitFor();
  if (process.env.TEST_BUZZ) {
    await seer.waitForFunction(() => window.pulses.length === 2);
    for (const p of [wolf, ...others])
      assert.equal(await p.evaluate(() => window.pulses.length), 1);
  }
  await seer.reload();
  await click(seer, "Geheime Karte öffnen");
  assert.equal(await seer.locator("h2").innerText(), "Seher");
  async function vote(p, target) {
    await p
      .locator(".choices button")
      .filter({ hasText: target.nickname })
      .first()
      .click();
    await click(p, "Auswahl bestätigen");
    await p.getByText(/Bestätigt ·/).waitFor();
  }
  await vote(seer, wolf);
  await seer.getByText(/gehört zum Rudel/).waitFor();
  await next();
  await wolf.getByText("Das Rudel erwacht", { exact: true }).waitFor();
  await click(wolf, "Geheime Karte öffnen");
  await vote(wolf, others[0]);
  await next();
  await screen.getByText(/In der Nacht ausgeschieden/).waitFor();
  await next();
  await screen.getByText("Dorfversammlung").waitFor();
  await next();
  for (const p of [seer, ...others.slice(1)]) await vote(p, wolf);
  await next();
  await screen.getByText("Das Urteil").waitFor();
  await next();
  await screen.getByText("Das Dorf gewinnt!").waitFor();
  await snap(screen, "result");
  await click(host, "Revanche in der Lobby");
  await host.getByText("Runde starten").waitFor();
  assert.deepEqual(failures, []);
  console.log(
    "Browserlauf bestanden · fünf Sitzungen, Reconnect, Dorfsieg und Revanche",
  );
} finally {
  await phone?.close();
  await browser?.close();
  if (server.exitCode === null && server.signalCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
  await rm(tmp, { recursive: true, force: true, maxRetries: 3 });
}
