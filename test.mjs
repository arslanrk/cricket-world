import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 580 } });
  page.setDefaultTimeout(12000);
  page.on("pageerror", console.error);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement("canvas");
      c.width = 384;
      c.height = 288;
      const ctx = c.getContext("2d");
      let x = 0;
      setInterval(() => {
        if (document.querySelector("b").textContent === "Swing!") x += 22;
        ctx.fillStyle = "#222";
        ctx.fillRect(0, 0, 384, 288);
        ctx.fillStyle = "#faa";
        ctx.fillRect(60 + x, 120, 92, 90);
        ctx.fillStyle = "#457dea";
        ctx.fillRect(70 + x, 120, 46, 90);
      }, 33);
      return c.captureStream(30);
    };
  });
  await page.goto("http://localhost:5173/");
  await page.click("#enable");
  await page.click("#skip");
  await page.waitForFunction(
    () => document.querySelector("#overs").textContent === "0.1",
  );
  console.log(await page.locator("body").innerText());
  assert.ok(parseInt(await page.locator("#runs").innerText()) > 0);
  await page.keyboard.press("Escape");
  assert.equal(
    await page.locator("video").evaluate((v) => v.srcObject === null),
    true,
  );
  await page.click("#keys");
  // The next ball is random and a bouncer can clear the stumps.
  await page.waitForFunction(() => document.querySelector("b").textContent.includes("Get ready"));
  const short = (await page.locator("b").innerText()).includes("Bouncer");
  await page.waitForFunction(
    () => document.querySelector("#overs").textContent === "0.2",
  );
  assert.ok((await page.locator("#runs").innerText()).endsWith(short ? "/0" : "/1"));
  assert.equal(await page.locator("#timing").textContent(), "No swing");
  console.log("Motion, camera release, pause, resume and missed delivery passed");
} finally {
  await browser.close();
}
