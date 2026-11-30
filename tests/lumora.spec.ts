import { test, expect } from "@playwright/test";

test("lumora adaptation smoke", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text().slice(0, 200));
  });

  await page.goto("/index.html", { waitUntil: "domcontentloaded" });
  const loadingVisible = await page.locator("#loader").isVisible();
  const initialCount = await page.locator("#loaderCount").textContent();
  await page.waitForTimeout(3500);
  const loaderGone = (await page.locator("#loader").count()) === 0;
  const bodyReady = await page.evaluate(() =>
    document.body.classList.contains("ready"),
  );
  const h1 = (await page.locator("h1").innerText()).replace(/\s+/g, " ").trim();
  const heroVisible = await page.locator(".hero-title").isVisible();
  console.log(
    JSON.stringify({
      loadingVisible,
      initialCount,
      loaderGone,
      bodyReady,
      h1,
      heroVisible,
    }),
  );
  expect(loadingVisible).toBe(true);
  expect(loaderGone).toBe(true);
  expect(bodyReady).toBe(true);
  expect(h1).toContain("I build the");

  // sections present
  for (const id of ["home", "about", "works", "services", "contact"]) {
    await expect(page.locator("#" + id)).toHaveCount(1);
  }
  await expect(page.locator(".work-card")).toHaveCount(4);
  await expect(page.locator(".service-row")).toHaveCount(4);
  await expect(page.locator("[data-count]")).toHaveCount(4);
  await page.screenshot({
    path: process.env.TEMP + "\\opencode-shots\\lumora-hero.png",
  });

  // stats count-up: scroll past the trigger end and verify the final values
  await page.locator(".stats-panel").scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const el = document.querySelector(".stats-panel")!;
    window.scrollTo(0, el.getBoundingClientRect().bottom + window.pageYOffset);
  });
  await page.waitForTimeout(900);
  const counts = await page.locator("[data-count]").allTextContents();
  console.log("stats:", JSON.stringify(counts));
  expect(counts).toEqual(["9+", "2", "4+", "2"]);

  // liquid brush paints the second project image along the cursor trail
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const vw = page.viewportSize()!.width;
  const startX = vw * 0.55;
  await page.mouse.move(startX, 300);
  for (let i = 0; i < 18; i++)
    await page.mouse.move(startX + i * (vw * 0.02), 300 + Math.sin(i) * 40);
  await page.waitForTimeout(250);
  const painted = await page.evaluate(() => {
    const c = document.getElementById("liquidCanvas") as HTMLCanvasElement;
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++;
    return n;
  });
  expect(painted).toBeGreaterThan(1000);

  // nav menu
  await page.locator("#menuOpen").click();
  await expect(page.locator("#navMenu")).toBeVisible();
  await page.locator("#menuClose").click();
  await page.waitForTimeout(600);
  await expect(page.locator("#navMenu")).toBeHidden();

  // modal + submit
  await page.locator("#menuOpen").click();
  await page.locator("#navMenu [data-modal]").click();
  await page.waitForTimeout(700);
  await expect(page.locator("#requestModal")).toBeVisible();
  await page.locator("#fName").fill("Test Person");
  await page.locator("#fEmail").fill("test@example.com");
  await page.locator("#fProject").fill("A real project description.");
  await page.locator("#sendBtn").click();
  await page.waitForTimeout(900);
  await expect(page.locator(".success")).toBeVisible();

  console.log("errors:", JSON.stringify(errors.slice(0, 6)));
  expect(errors.filter((e) => !e.includes("favicon"))).toEqual([]);
});
