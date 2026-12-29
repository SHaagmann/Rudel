import { _electron as electron } from "playwright-core";
import { resolve } from "node:path";
import { strict as assert } from "node:assert";
const app = await electron.launch({
  executablePath: resolve("release/win-unpacked/Rudel.exe"),
  args: ["--user-data-dir=" + resolve(".playwright/desktop")],
  timeout: 15000,
});
let endpoint;
try {
  const win = await app.firstWindow();
  win.setDefaultTimeout(7500);
  await win.getByText("Lobby öffnen").click();
  const second = app.waitForEvent("window", { timeout: 8000 });
  await win.getByText("Dorfplatz öffnen").click();
  const screen = await second;
  await screen.locator("img").waitFor({ timeout: 7500 });
  assert.ok(screen.url().endsWith("/screen"));
  endpoint = screen.url();
  await screen.getByText("Ton aktivieren").click();
  await screen.getByText("Ton an").waitFor({ timeout: 4000 });
  await screen.waitForFunction(
    () =>
      speechSynthesis
        .getVoices()
        .some((v) => v.localService && v.lang.toLowerCase().startsWith("de")),
    undefined,
    { timeout: 3500 },
  );
  console.log("Lokale deutsche Stimme verfügbar");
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
