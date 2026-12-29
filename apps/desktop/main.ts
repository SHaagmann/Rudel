import { app, BrowserWindow, dialog } from "electron";
import { join } from "node:path";
import { serve } from "../server";
let game: Awaited<ReturnType<typeof serve>> | undefined;
let screen: BrowserWindow | undefined;
function windowFor(title: string) {
  const w = new BrowserWindow({
    title,
    width: 1320,
    height: 860,
    minWidth: 380,
    minHeight: 620,
    backgroundColor: "#06131b",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  w.webContents.on("will-navigate", (e) => e.preventDefault());
  w.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  w.webContents.on("before-input-event", (_, e) => {
    if (e.type === "keyDown" && e.key === "F11")
      w.setFullScreen(!w.isFullScreen());
  });
  return w;
}
app
  .whenReady()
  .then(async () => {
    const file = join(app.getPath("userData"), "rudel-history.json");
    game = await serve({ file }).catch((e) => {
      if (e.code !== "EADDRINUSE") throw e;
      return serve({ port: 0, file });
    });
    const host = windowFor("Rudel · Steuerung");
    host.webContents.setWindowOpenHandler(({ url }) => {
      if (url === game!.base + "/screen") {
        if (!screen || screen.isDestroyed()) {
          screen = windowFor("Rudel · Dorfplatz");
          void screen.loadURL(url);
        } else screen.focus();
      }
      return { action: "deny" };
    });
    host.on("closed", () => {
      if (game) app.quit();
    });
    await host.loadURL(game.host);
  })
  .catch((err) => {
    dialog.showErrorBox("Rudel konnte nicht starten", String(err));
    app.quit();
  });
app.on("before-quit", (e) => {
  if (game) {
    e.preventDefault();
    const server = game;
    game = undefined;
    // Close renderers first so their sockets cannot reconnect during shutdown.
    for (const window of BrowserWindow.getAllWindows()) window.destroy();
    const watchdog = setTimeout(() => app.exit(1), 4500);
    void server.close().finally(() => {
      clearTimeout(watchdog);
      app.exit(0);
    });
  }
});
