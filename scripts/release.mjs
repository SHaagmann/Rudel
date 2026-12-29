import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const { version } = JSON.parse(read("package.json"));
const tag = "v" + version;
const repo = "SHaagmann/Rudel";
const web = "https://github.com/" + repo;
const stable = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const installer = "Rudel-Setup-" + version + ".exe";
const guide = "Rudel-Spielanleitung-" + version + ".md";
const log = "CHANGELOG-" + version + ".md";
const dir = "delivery/";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

export function checkVersion(ref) {
  assert.match(tag, stable);
  const lock = JSON.parse(read("package-lock.json"));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[""].version, version);
  if (ref?.startsWith("refs/tags/"))
    assert.equal(
      ref,
      "refs/tags/" + tag,
      "Tag und package.json müssen übereinstimmen",
    );
  return version;
}

function changes() {
  const notes = "docs/releases/" + version + ".md";
  if (existsSync(notes)) {
    const body = read(notes).trim();
    assert.ok(body, "Leere Release-Notizen");
    return body;
  }
  const head = git("rev-parse", "HEAD");
  const previous = git("tag", "--merged", "HEAD", "--sort=-version:refname")
    .split("\n")
    .find((t) => stable.test(t) && git("rev-list", "-1", t) !== head);
  const range = previous ? previous + "..HEAD" : "HEAD";
  const commits = git("log", "--no-merges", "--format=%H %s", range);
  assert.ok(commits, "Keine Änderungen gefunden");
  const items = commits.split("\n").map((line) => {
    const sha = line.slice(0, 40);
    // Keep untrusted commit titles in Markdown code spans, not links or HTML.
    const subject = line.slice(41).replaceAll("`", "’").replaceAll("@", "＠");
    return (
      "- `" +
      subject +
      "` ([" +
      sha.slice(0, 7) +
      "](" +
      web +
      "/commit/" +
      sha +
      "))"
    );
  });
  const title = previous ? "Änderungen seit " + previous : "Änderungen";
  return "## " + title + "\n\n" + items.join("\n");
}

function prepare() {
  const text = read("README.md");
  const end = text.indexOf("\n## Entwicklung\n");
  assert.ok(
    end > 0 &&
      text.startsWith("# RUDEL\n") &&
      text.includes("**Windows-Installer**"),
    "README-Struktur prüfen",
  );
  const instructions = text
    .slice(0, end)
    .replace("# RUDEL", "# RUDEL " + version)
    .replace("**Windows-Installer**", "**" + installer + "**")
    .replace("/releases/latest", "/releases/tag/" + tag)
    .trim();
  writeFileSync(
    dir + guide,
    instructions + "\n\n" + read("docs/regeln.md").trim() + "\n",
  );
  writeFileSync(dir + log, "# RUDEL " + version + "\n\n" + changes() + "\n");
}

function bundle(signed) {
  assert.deepEqual(readdirSync(dir).sort(), [installer, guide, log].sort());
  const files = [installer, guide, log].map((name) => {
    const data = readFileSync(dir + name);
    assert.ok(data.length > 0);
    return {
      name,
      data,
      digest: "sha256:" + createHash("sha256").update(data).digest("hex"),
    };
  });
  const body = [
    read(dir + log)
      .replace(/^# RUDEL [^\n]+\n+/, "")
      .trim()
      .slice(0, 8000),
    "## Downloads",
    files
      .map(
        ({ name }, i) =>
          "- [" +
          ["Windows-Installer (x64)", "Spielanleitung", "Changelog"][i] +
          "](" +
          web +
          "/releases/download/" +
          tag +
          "/" +
          name +
          ")",
      )
      .join("\n"),
    signed
      ? "Der Windows-Installer ist digital signiert. Die Authenticode-Signatur wurde vor der Veröffentlichung geprüft."
      : "**Der Windows-Installer ist nicht digital signiert.** Windows kann beim Start eine Warnung anzeigen.",
    "SHA-256 des Installers\n\n`" + files[0].digest.slice(7) + "`",
    "[Browser-Demo](https://shaagmann.github.io/rudel-site/) · [Build auf GitHub](" +
      web +
      "/actions/runs/" +
      process.env.GITHUB_RUN_ID +
      ")",
  ].join("\n\n");
  return { files, body };
}

export async function publish({ files, body }, sha, api) {
  const head = await api("/commits/" + tag);
  assert.equal(head.sha, sha, "Der Tag wurde während des Builds geändert");
  const latest = await api("/releases/latest");
  assert.match(latest.tag_name, stable);
  const compare = (value) => value.slice(1).split(".").map(Number);
  const old = compare(latest.tag_name);
  const diff = compare(tag)
    .map((part, i) => part - old[i])
    .find((n) => n !== 0);
  assert.ok(
    diff > 0,
    "Die Version ist bereits veröffentlicht oder älter als das aktuelle Release",
  );
  const existing = await api("/releases?per_page=100");
  assert.ok(
    !existing.some((r) => r.tag_name === tag),
    "Release oder Entwurf existiert bereits. Bitte in GitHub prüfen.",
  );
  const draft = await api("/releases", "POST", {
    tag_name: tag,
    target_commitish: sha,
    name: "RUDEL " + version,
    body,
    draft: true,
    prerelease: false,
  });
  assert.equal(draft.draft, true);
  const path = "/releases/" + draft.id;
  for (const file of files)
    await api(
      path + "/assets?name=" + encodeURIComponent(file.name),
      "POST",
      undefined,
      file,
    );
  const checked = await api(path);
  assert.equal(checked.tag_name, tag);
  assert.equal(checked.draft, true);
  assert.equal(checked.assets.length, files.length);
  for (const file of files) {
    const asset = checked.assets.find((a) => a.name === file.name);
    assert.equal(asset?.state, "uploaded");
    assert.equal(asset.size, file.data.length);
    assert.equal(asset.digest, file.digest);
  }
  assert.equal((await api("/commits/" + tag)).sha, sha);
  const result = await api(path, "PATCH", {
    draft: false,
    prerelease: false,
    make_latest: "true",
  });
  assert.equal(result.draft, false);
  assert.equal(result.tag_name, tag);
  console.log(result.html_url);
}

async function github(endpoint, method = "GET", json, file) {
  const host = file ? "uploads.github.com" : "api.github.com";
  const response = await fetch(
    "https://" + host + "/repos/" + repo + endpoint,
    {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(300000),
      headers: {
        Authorization: "Bearer " + process.env.GH_TOKEN,
        Accept: "application/vnd.github+json",
        "Content-Type": file
          ? file.name.endsWith(".exe")
            ? "application/octet-stream"
            : "text/markdown"
          : "application/json",
      },
      body: file?.data ?? JSON.stringify(json),
    },
  );
  if (!response.ok)
    throw Error(method + " " + endpoint + " HTTP " + response.status);
  return response.json();
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const {
    GITHUB_REF,
    GITHUB_REPOSITORY,
    GITHUB_EVENT_NAME,
    GITHUB_OUTPUT,
    GITHUB_SHA,
    GH_TOKEN,
  } = process.env;
  const mode = process.argv[2];
  checkVersion(GITHUB_REF);
  if (mode === "check") {
    if (GITHUB_OUTPUT)
      writeFileSync(GITHUB_OUTPUT, "version=" + version + "\n", { flag: "a" });
  } else if (mode === "prepare") {
    prepare();
    for (const { name, digest } of bundle(process.env.SIGNED === "true").files)
      console.log(name, digest);
  } else if (mode === "publish") {
    assert.equal(GITHUB_REPOSITORY, repo);
    assert.equal(GITHUB_EVENT_NAME, "push");
    assert.equal(GITHUB_REF, "refs/tags/" + tag);
    assert.equal(git("rev-parse", "HEAD"), GITHUB_SHA);
    assert.ok(GH_TOKEN);
    await publish(bundle(process.env.SIGNED === "true"), GITHUB_SHA, github);
  } else throw Error("check, prepare oder publish angeben");
}
