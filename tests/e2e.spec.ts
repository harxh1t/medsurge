import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const ROUTES = [
  "/",
  "/command-center",
  "/stockout",
  "/emergency",
  "/transfers",
  "/expiry",
  "/procurement",
  "/trends",
];

const OUT_DIR = path.join(process.cwd(), "test-results", "screenshots");

test.describe("MedSurge Routes & Health", () => {
  test("GET /api/health returns 200 with well-formed JSON", async ({ request }) => {
    const res = await request.get("/api/health");
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    expect(body.seedVersion).toBe("20261209");
  });

  for (const route of ROUTES) {
    test(`Route ${route} renders cleanly at 1440x900 and 390x844 with zero console errors`, async ({
      page,
    }) => {
      fs.mkdirSync(OUT_DIR, { recursive: true });
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));

      // Desktop 1440x900
      await page.setViewportSize({ width: 1440, height: 900 });
      const res = await page.goto(route, { waitUntil: "networkidle" });
      expect(res?.status()).toBe(200);
      const slug = route === "/" ? "home" : route.slice(1);
      await page.screenshot({ path: path.join(OUT_DIR, `${slug}-1440.png`) });

      const overflowDesktop = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflowDesktop).toBe(false);

      // Mobile 390x844
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: path.join(OUT_DIR, `${slug}-390.png`) });
      const overflowMobile = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflowMobile).toBe(false);

      expect(errors).toEqual([]);
    });
  }
});
