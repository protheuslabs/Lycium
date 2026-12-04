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

test("renews a Supabase session while the learner keeps Lycium open", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({
      userId: "test-user",
      email: "learner@example.test",
      accessToken: "old-access-token",
      refreshToken: "old-refresh-token",
      expiresAt: Date.now() + 61_000,
    }));
  });
  let renewalRequests = 0;
  await page.route("**/auth/v1/token?grant_type=refresh_token", async route => {
    renewalRequests += 1;
    expect(route.request().postDataJSON()).toEqual({ refresh_token: "old-refresh-token" });
    await route.fulfill({ json: {
      access_token: "renewed-access-token",
      refresh_token: "renewed-refresh-token",
      expires_in: 3600,
      user: { id: "test-user", email: "learner@example.test" },
    } });
  });
  await page.goto("/Lycium/catalog/");
  await expect(page.getByRole("heading", { name: "Courses" })).toBeVisible();
  await page.clock.fastForward(2_000);
  await expect.poll(() => renewalRequests).toBe(1);
});

test("reports an expired magic link and removes callback errors from the URL", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  await page.goto("/Lycium/catalog/#error=access_denied&error_description=Email+link+is+invalid+or+has+expired");
  await expect(page).toHaveURL(/\/Lycium\/catalog\/?$/);
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await expect(page.getByText("The sign-in link is invalid or expired. Request a new link.")).toBeVisible();
});

test("requests a PKCE magic link using Lycium's deployed base-path callback URL", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  let requestedRedirect = "";
  await page.route("**/auth/v1/otp**", async route => {
    const requestUrl = new URL(route.request().url());
    requestedRedirect = requestUrl.searchParams.get("redirect_to") ?? "";
    expect(route.request().postDataJSON()).toMatchObject({ email: "learner@example.test", create_user: true, code_challenge_method: "s256" });
    await route.fulfill({ status: 200, body: "{}" });
  });
  await page.goto("/Lycium/catalog/");
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByLabel("Email address").fill("learner@example.test");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Sign-in link sent. Open it in this browser to sign in.")).toBeVisible();
  expect(new URL(requestedRedirect).pathname).toBe("/Lycium/catalog");
});
