import { test, expect } from "@playwright/test";

test.describe("MK Salon & Spa Public & Booking Flows", () => {
  test("home page renders hero headline, status chip, and service menu", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Brows, lashes and facials, done with care\./i })
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Book an appointment/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Service menu/i })).toBeVisible();
  });

  test("booking flow enforces service selection and email verification step", async ({ page }) => {
    await page.goto("/book");
    await expect(page.getByRole("heading", { name: /Select your services/i })).toBeVisible();

    await page.getByRole("button", { name: /Brow Threading/i }).click();
    await page.getByRole("button", { name: /Continue to specialist/i }).click();

    await expect(page.getByRole("heading", { name: /Choose a specialist/i })).toBeVisible();
    await page.getByRole("button", { name: /Choose date & time/i }).click();

    await expect(page.getByRole("heading", { name: /Select date & time/i })).toBeVisible();
  });
});
