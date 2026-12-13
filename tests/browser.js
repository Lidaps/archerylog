import { chromium } from "playwright";
import binary from "@sparticuz/chromium";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { validate } from "../app/transfer.js";
await mkdir(".local", { recursive: true });
const server = createServer(async (req, res) => {
  try {
    let file = req.url.slice(1);
    if (!/^app\/[\w.-]*$/.test(file)) throw Error();
    if (file === "app/") file += "index.html";
    const bytes = await readFile(file);
    res.setHeader(
      "content-type",
      {
        html: "text/html",
        js: "application/javascript",
        css: "text/css",
        png: "image/png",
        webmanifest: "application/manifest+json",
      }[file.split(".").pop()] || "text/plain",
    );
    res.end(bytes);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + server.address().port + "/app/";
const browser = await chromium.launch({
  executablePath: await binary.executablePath(),
  args: binary.args,
});
const ctx = await browser.newContext({
  hasTouch: true,
  viewport: { width: 390, height: 844 },
  isMobile: true,
});
const errors = [];
async function page() {
  const p = await ctx.newPage();
  p.setDefaultTimeout(3500);
  p.on("pageerror", (err) => {
    errors.push(err);
    console.error(err);
  });
  p.on("dialog", (d) => {
    console.log(d.message());
    d.accept();
  });
  return p;
}
let p = await page();
const click = (name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const wait = (t) => p.getByText(t, { exact: false }).first().waitFor();
const fill = (k, v) => p.fill("[name=" + k + "]", v);
const select = (k, v) => p.selectOption("[name=" + k + "]", v);
const download = async (t) => {
  const [file] = await Promise.all([p.waitForEvent("download"), click(t)]);
  return readFile(await file.path());
};
async function drag(cancel = false) {
  const el = p.locator("#pad");
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const c = await ctx.newCDPSession(p);
  for (const [type, touchPoints] of [
    ["touchStart", [{ x: x - 33, y }]],
    ["touchMove", [{ x, y }]],
    [cancel ? "touchCancel" : "touchEnd", []],
  ])
    await c.send("Input.dispatchTouchEvent", { type, touchPoints });
  await c.detach();
}
try {
  await p.goto(url + "style.css");
  await p.evaluate(
    () =>
      new Promise((resolve) => {
        const r = indexedDB.open("ArcheryLog:/app/", 1);
        r.onupgradeneeded = () =>
          r.result
            .createObjectStore("book")
            .put({ version: 1, people: [], places: [], sessions: [] }, "state");
        r.onsuccess = () => {
          r.result.close();
          resolve();
        };
      }),
  );
  await p.goto(url);
  await wait("Willkommen");
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  await click("Stammdaten");
  for (const [k, v] of [
    ["people", "Test"],
    ["places", "Halle"],
  ]) {
    await p.fill("#" + k + " [name=name]", v);
    await p.click("#" + k + " button.primary");
  }
  await click("Neues Schießen");
  await click("Schießen starten");
  await p.screenshot({ path: ".local/mobile.png" });
  await drag(true);
  await wait("0/3");
  await drag();
  await wait("#1 · 10");
  await click("#1 · 10");
  await select("manual", "9");
  await wait("#1 · 9 *");
  await click("M · Fehlschuss");
  await click("M · Fehlschuss");
  await click("Nächste Passe");
  await p.waitForTimeout(120);
  await p.close();
  await ctx.setOffline(true);
  p = await page();
  await p.goto(url);
  await click("Fortsetzen");
  await wait("Passe 2");
  await drag();
  await click("Zwischenanalyse");
  await wait("Positionen · Schätzwerte");
  await click("Zurück zur Passe");
  await click("Beenden");
  await wait("Die Auswahl ändert");
  await click("Schießbuch");
  await click("Öffnen");
  await p.locator("#selection input").nth(2).uncheck();
  await wait("Ø 3,33");
  await click("Filter speichern");
  await click("Filter zurücksetzen");
  await click("Filter laden");
  assert.equal(await p.locator("#selection input").nth(2).isChecked(), false);
  await click("Neues Schießen");
  await select("count", "6");
  await fill("limit", "6");
  await click("Schießen starten");
  await p.setViewportSize({ width: 1280, height: 850 });
  for (let i = 0; i < 6; i++) await p.locator("#pad").click();
  await wait("6/6");
  await p.locator("#pad").click();
  await wait("6/6");
  await click("Limit erreicht · Abschließen");
  await click("Korrigieren");
  await click("#1 · 10");
  await p.locator("#pad").click({ position: { x: 50, y: 50 } });
  await wait("#1 · M");
  await click("Rückgängig");
  await click("Zur Auswertung");
  await click("Statistik");
  await wait("Gruppengröße (mm)");
  await p.locator("#selection input").first().uncheck();
  await wait("60 · Ø 10");
  await p.locator("summary").first().click();
  const pdf = await download("PDF speichern");
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  assert.ok(pdf.toString("latin1").match(/\/Type \/Page\b/g).length >= 2);
  await click("Einstellungen");
  const json = await download("JSON-Backup");
  const data = validate(JSON.parse(json));
  assert.equal(data.sessions.length, 2);
  assert.equal(data.sessions[0].ends[0].arrows[0].manual, 9);
  assert.ok((await download("CSV")).toString().includes("Test"));
  await click("Schießbuch");
  await click("Löschen");
  await click("Einstellungen");
  await select("mode", "Vollständig ersetzen");
  await p.setInputFiles("#file", {
    name: "backup.json",
    mimeType: "application/json",
    buffer: json,
  });
  await p.waitForTimeout(150);
  await p.reload();
  await click("Schießbuch");
  assert.equal(await p.getByRole("button", { name: "Öffnen" }).count(), 2);
  const single = await download("JSON");
  assert.equal(JSON.parse(single).sessions.length, 1);
  await click("Löschen");
  await click("Einstellungen");
  await p.setInputFiles("#file", {
    name: "einheit.json",
    mimeType: "application/json",
    buffer: single,
  });
  await p.waitForTimeout(120);
  await click("Schießbuch");
  assert.equal(await p.getByRole("button", { name: "Öffnen" }).count(), 2);
  await click("Einstellungen");
  await select("theme", "Dunkel");
  await click("Standards speichern");
  assert.ok(await p.locator("html.dark").count());
  await p.setViewportSize({ width: 768, height: 1024 });
  await click("Startseite");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    768,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Chromium OK · Migration, Touch, Offline, Statistik, PDF, CSV, Backup",
  );
} catch (err) {
  console.log((await p.locator("body").innerText()).slice(0, 900));
  throw err;
} finally {
  await browser.close();
  server.close();
}
