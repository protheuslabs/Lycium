import { expect, test } from "@playwright/test";


test("restores an account after refresh and clears it on sign-out", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  const email = "learner@example.test";
  await page.addInitScript(() => {
    if (new URL(location.href).searchParams.has("code")) {
      localStorage.setItem("lycium-course-auth-pkce-verifier-v1", "test-verifier");
    }
  });
  await page.route("**/auth/v1/token?grant_type=pkce", async route => {
    expect(route.request().postDataJSON()).toEqual({ auth_code: "test-code", code_verifier: "test-verifier" });
    await route.fulfill({ json: { access_token: "test-token", refresh_token: "test-refresh", expires_in: 3600, user: { id: "test-user", email } } });
  });
  await page.route("**/auth/v1/logout", route => route.fulfill({ status: 204 }));
  await page.goto("/Lycium/catalog/?code=test-code");
  await expect(page).toHaveURL(/\/Lycium\/catalog\/?$/);
  await page.reload();
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: email }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.reload();
  await page.getByRole("button", { name: "More options" }).click();
  await expect(page.getByRole("button", { name: "Sign in or create account" })).toBeVisible();
});
