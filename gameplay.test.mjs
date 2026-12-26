import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 580 } });
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    window.ms = 1000;
    performance.now = () => window.ms;
  });
  for (const [r, delta, grade] of [
    [0.5, 0, "Perfect"],
    [0.5, 60, "Good"],
    [0.5, -130, "Early"],
    [0.5, 130, "Late"],
    [0.5, null, "No swing"],
    [0.99, null, "No swing"],
  ]) {
    await page.goto("http://localhost:5173");
    await page.evaluate((n) => (Math.random = () => n), r);
    await page.click("#keys");
    await page.evaluate(() => (window.ms = 3500));
    const short = r > 0.9;
    await page.getByText(short ? /Bouncer · Get ready/ : /Good length · Get ready/).waitFor();
    if (delta !== null) {
      await page.evaluate((d) => (window.ms = 4545 + d), delta);
      await page.keyboard.press("Space");
    }
    await page.evaluate(() => (window.ms = 5000));
    await page.locator("#timing").filter({ hasText: grade }).waitFor();
    if (delta === null) {
      assert.equal(await page.locator("#runs").innerText(), short ? "0/0" : "0/1");
    }
  }
  console.log("Keyboard timing, bowled and bouncer dot ball passed");
} finally {
  await browser.close();
}
