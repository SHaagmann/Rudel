import { serve } from "./index";
serve({ port: Number(process.env.PORT ?? 3000), file: "rudel-history.json" })
  .then((server) => {
    console.log(
      "RUDEL\nPrivate Steuerung am PC  " +
        server.host +
        "\nÖffentliche Anzeige     " +
        server.base +
        "/screen\nMitspielen im WLAN      " +
        server.join +
        "\nNur im privaten Netzwerk freigeben. Strg+C beendet den Server.",
    );
    process.once("SIGINT", () => void server.close());
  })
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
