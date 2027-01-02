import { _electron as electron } from "playwright-core";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
const app = await electron.launch({
  executablePath: resolve(
    process.env.RUDEL_EXE ?? "release/win-unpacked/Rudel.exe",
  ),
  args: ["--user-data-dir=" + resolve(".playwright/desktop-" + Date.now())],
  timeout: 15000,
});
let endpoint;
try {
  const win = await app.firstWindow();
  win.setDefaultTimeout(7500);
  const external = [];
  await win.context().route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1") return route.continue();
    external.push(url.hostname);
    return route.abort();
  });
  await win.getByRole("button", { name: "Alleine spielen" }).click();
  await win.getByRole("button", { name: "Seher", exact: true }).click();
  await win.getByText("Solorunde starten").click();
  await win.getByText("Nacht beginnen").click();
  await win.locator(".choices button").first().click();
  await win.getByText("Auswahl bestätigen").click();
  await win.locator(".soloNotes .note").first().waitFor();
  assert.equal(await win.locator(".roster .person").count(), 9);
  await win.getByText("Runde beenden").click();
  await win.getByText("Ja, beenden").click();
  await win.getByText("Zurück zum Hauptmenü").click();
  console.log(
    "Solorunde im Windows-Paket mit acht Bots und privater Seher-Aktion bestanden",
  );
  await win.getByText("Lobby öffnen").click();
  const second = app.waitForEvent("window", { timeout: 8000 });
  await win.getByText("Dorfplatz öffnen").click();
  const screen = await second;
  await screen.locator("img").waitFor({ timeout: 7500 });
  assert.ok(screen.url().endsWith("/screen"));
  endpoint = screen.url();
  await screen.getByText("Ton aktivieren").click();
  await screen.getByText("Ton an").waitFor({ timeout: 4000 });
  const files = await screen.evaluate(async () => {
    const names = [
      "cards",
      "dusk",
      "dusk2",
      "watch",
      "pair",
      "hunt",
      "hunt2",
      "shot",
      "potion",
      "talk",
      "talk2",
      "vote",
      "vote2",
      "runoff",
      "dawn",
      "dawn2",
      "verdict",
      "pack",
      "village",
      "fool",
    ].map((n) => "voice-" + n);
    names.push("forest", "moor", "wind", "storm", "bell", "howl");
    const ctx = new AudioContext();
    for (const name of names) {
      const response = await fetch("/" + name + ".mp3");
      const clip = await ctx.decodeAudioData(await response.arrayBuffer());
      if (clip.duration < 3) throw Error(name);
    }
    await ctx.close();
    return names.length;
  });
  assert.equal(files, 26);
  assert.deepEqual(external, []);
  console.log(
    "26 lokale Audiodateien decodiert. Keine externen Seitenanfragen.",
  );
  console.log("Desktop · Steuerung, zweites Fenster, QR und Ton geladen");
} finally {
  const timer = setTimeout(() => {
    console.error("Desktop nicht beendet");
    app.process().kill();
    process.exitCode = 1;
  }, 10000);
  try {
    await app.close();
    if (endpoint)
      await assert.rejects(
        fetch(endpoint, { signal: AbortSignal.timeout(2000) }),
      );
    console.log("Desktop beendet");
  } finally {
    clearTimeout(timer);
  }
}
