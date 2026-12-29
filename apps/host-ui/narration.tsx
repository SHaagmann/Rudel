import { useEffect, useState } from "react";
import { phases, type Phase } from "../../packages/shared";
// The controller and the local public window share the same origin. Recordings never go over the LAN.
function open() {
  return new Promise<IDBDatabase>((ok, fail) => {
    const req = indexedDB.open("rudel-narration", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("clips");
    req.onsuccess = () => ok(req.result);
    req.onerror = () => fail(req.error);
  });
}
async function clips(phase: Phase, files?: File[]): Promise<File[]> {
  const db = await open();
  try {
    return await new Promise<File[]>((ok, fail) => {
      const tx = db.transaction("clips", files ? "readwrite" : "readonly");
      const store = tx.objectStore("clips");
      if (files) store.put(files, phase);
      const read = store.get(phase);
      tx.oncomplete = () => ok(read.result ?? []);
      tx.onabort = () => fail(tx.error);
    });
  } finally {
    db.close();
  }
}
export async function recording(phase: Phase, night: number) {
  const files = await clips(phase);
  return files[(Math.max(1, night) - 1) % files.length];
}
export function Narration() {
  const [phase, set] = useState<Phase>("dusk"),
    [files, list] = useState<File[]>([]),
    [error, warn] = useState("");
  useEffect(() => {
    let active = true;
    list([]);
    clips(phase)
      .then((a) => {
        if (active) list(a);
      })
      .catch(() => warn("Lokaler Speicher ist nicht verfügbar."));
    return () => {
      active = false;
    };
  }, [phase]);
  async function save(next: File[]) {
    if (
      next.length > 5 ||
      next.some((f) => !f.type.startsWith("audio/") || f.size > 5000000)
    ) {
      warn("Maximal fünf Audiodateien bis je 5 MB pro Phase.");
      return;
    }
    try {
      list(await clips(phase, next));
      warn("");
    } catch {
      warn("Speichern fehlgeschlagen. Prüfe den freien Speicher.");
    }
  }
  return (
    <details>
      <summary>Eigene Ansagen</summary>
      <p>
        Wähle bis zu fünf kurze Aufnahmen pro Phase. Sie wechseln der Reihe nach
        und ersetzen die mitgelieferten Ansagen. Dateien bleiben im Browser auf
        diesem PC. Änderungen werden sofort gespeichert.
      </p>
      <select
        aria-label="Phase der Aufnahme"
        value={phase}
        onChange={(e) => set(e.target.value as Phase)}
      >
        {Object.entries(phases)
          .filter(([id]) => id !== "lobby")
          .map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
      </select>
      <input
        aria-label="Aufnahme hinzufügen"
        type="file"
        accept="audio/*"
        multiple
        onChange={(e) => {
          void save([...files, ...Array.from(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {error && <p role="alert">{error}</p>}
      {files.map((f, i) => (
        <div className="row" key={i}>
          {f.name}
          <button onClick={() => save(files.filter((_, j) => i !== j))}>
            Entfernen
          </button>
        </div>
      ))}
    </details>
  );
}
