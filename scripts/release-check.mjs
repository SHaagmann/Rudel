import { test } from "node:test";
import assert from "node:assert/strict";
import { checkVersion, publish } from "./release.mjs";

const tag = "v" + checkVersion();
const files = ["a.exe", "b.md", "c.md"].map((name) => ({
  name,
  digest: "sha256:" + name,
  data: Buffer.from(name),
}));
function simulate({
  badDigest = false,
  existing = false,
  latest = "v0.0.0",
  moved = false,
} = {}) {
  const calls = [];
  const draft = { tag_name: tag, id: 42, draft: true, assets: [] };
  const api = async (path, method = "GET", json, file) => {
    calls.push(method);
    if (path === "/commits/" + tag)
      return { sha: moved ? "other" : "expected" };
    if (path === "/releases/latest") return { tag_name: latest };
    if (path === "/releases?per_page=100") return existing ? [draft] : [];
    if (path === "/releases" && method === "POST") {
      assert.equal(json.draft, true);
      assert.equal(json.tag_name, tag);
      return draft;
    }
    if (path.startsWith("/releases/42/assets?name=")) {
      draft.assets.push({
        name: file.name,
        size: file.data.length,
        digest: badDigest ? "different" : file.digest,
        state: "uploaded",
      });
      return {};
    }
    if (path === "/releases/42" && method === "GET") return draft;
    if (path === "/releases/42" && method === "PATCH") {
      assert.equal(draft.assets.length, 3);
      assert.deepEqual(json, {
        draft: false,
        prerelease: false,
        make_latest: "true",
      });
      return { ...draft, ...json, html_url: "Simuliertes Release" };
    }
    throw Error("Unerwarteter Aufruf " + path);
  };
  return {
    calls,
    run: () => publish({ files, body: "Test" }, "expected", api),
  };
}

test("package.json, Lockfile und Tag müssen übereinstimmen", () => {
  checkVersion("refs/tags/" + tag);
  assert.throws(() => checkVersion("refs/tags/" + tag + "-rc.1"));
});
test("Erst nach Prüfung aller drei Assets veröffentlichen", async () => {
  const { calls, run } = simulate();
  await run();
  assert.deepEqual(
    calls.filter((c) => c !== "GET"),
    ["POST", "POST", "POST", "POST", "PATCH"],
  );
});
test("Bei falscher Prüfsumme bleibt das Release ein Entwurf", async () => {
  const { calls, run } = simulate({ badDigest: true });
  await assert.rejects(run);
  assert.ok(!calls.includes("PATCH"));
});
for (const config of [
  { existing: true },
  { latest: tag },
  { latest: "v9999.0.0" },
  { moved: true },
]) {
  test("Kein Schreibzugriff bei " + JSON.stringify(config), async () => {
    const { calls, run } = simulate(config);
    await assert.rejects(run);
    assert.ok(calls.every((c) => c === "GET"));
  });
}
