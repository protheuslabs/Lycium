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
  await expect(page.getByText("The sign-in or recovery link is invalid or expired. Request a new link.")).toBeVisible();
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
  await page.getByLabel("Email address").fill("learner@example.test");
  await page.getByRole("button", { name: "Email sign-in link", exact: true }).click();
  await expect(page.getByText("Sign-in link sent. Open it in this browser to sign in.")).toBeVisible();
  expect(new URL(requestedRedirect).pathname).toBe("/Lycium/catalog");
});

test("signs in with email and password and shares the session with the account menu", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  await page.route("**/auth/v1/token?grant_type=password", async route => {
    expect(route.request().postDataJSON()).toEqual({ email: "learner@example.test", password: "correct-horse-battery" });
    await route.fulfill({ json: { access_token: "password-access", refresh_token: "password-refresh", expires_in: 3600, user: { id: "learner-1", email: "learner@example.test" } } });
  });
  await page.goto("/Lycium/catalog/");
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByLabel("Email address").fill("learner@example.test");
  await page.getByLabel("Password", { exact: true }).fill("correct-horse-battery");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Signed in as")).toBeVisible();
  await expect(page.getByLabel("Lycium account").getByText("learner@example.test")).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-course-author-session-v1") ?? "null").userId)).toBe("learner-1");
});

test("creates an account through PKCE and preserves the deployed base-path redirect", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  let redirect = "";
  await page.route("**/auth/v1/signup**", async route => {
    const url = new URL(route.request().url());
    redirect = url.searchParams.get("redirect_to") ?? "";
    expect(route.request().postDataJSON()).toMatchObject({ email: "new-learner@example.test", password: "long-password-123", code_challenge_method: "s256" });
    await route.fulfill({ json: { user: { id: "new-learner", email: "new-learner@example.test" } } });
  });
  await page.goto("/Lycium/catalog/");
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByRole("tab", { name: "Create account" }).click();
  await page.getByLabel("Email address").fill("new-learner@example.test");
  await page.getByLabel("Password (8 characters minimum)").fill("long-password-123");
  await page.getByLabel("Confirm password").fill("long-password-123");
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByText("Account created. Check your email to verify your address, then return here to sign in.")).toBeVisible();
  expect(new URL(redirect).pathname).toBe("/Lycium/catalog");
});

test("requests password recovery and updates a password from a recovery session", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  let resetRedirect = "";
  await page.route("**/auth/v1/recover**", async route => {
    resetRedirect = new URL(route.request().url()).searchParams.get("redirect_to") ?? "";
    expect(route.request().postDataJSON()).toMatchObject({ email: "learner@example.test", code_challenge_method: "s256" });
    await route.fulfill({ status: 200, body: "{}" });
  });
  await page.goto("/Lycium/catalog/");
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.getByLabel("Email address").fill("learner@example.test");
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If an account uses that address, a password reset link is on its way.")).toBeVisible();
  expect(new URL(resetRedirect).pathname).toBe("/Lycium/catalog");

  await page.addInitScript(() => {
    localStorage.setItem("lycium-course-author-session-v1", JSON.stringify({ userId: "recovery-user", email: "learner@example.test", accessToken: "recovery-access", refreshToken: "recovery-refresh", expiresAt: Date.now() + 3_600_000 }));
  });
  await page.route("**/auth/v1/user", async route => {
    expect(route.request().method()).toBe("PUT");
    expect(route.request().postDataJSON()).toEqual({ password: "replacement-password-123" });
    await route.fulfill({ json: { id: "recovery-user", email: "learner@example.test" } });
  });
  await page.goto("/Lycium/catalog/?type=recovery");
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  const accountDialog = page.getByRole("dialog", { name: "Choose a new password" });
  await accountDialog.getByLabel("New password", { exact: true }).fill("replacement-password-123");
  await accountDialog.getByLabel("Confirm new password", { exact: true }).fill("replacement-password-123");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText("Your password is updated. You can continue to your account.")).toBeVisible();
  expect(new URL(page.url()).searchParams.has("type")).toBe(false);
});

test("starts Google OAuth with a PKCE callback under the Lycium Pages base path", async ({ page }) => {
  test.skip(!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "Requires public Auth configuration");
  let authorizationUrl: URL | null = null;
  await page.route("**/auth/v1/authorize**", async route => {
    authorizationUrl = new URL(route.request().url());
    await route.fulfill({ status: 200, body: "OAuth provider handoff intercepted for deterministic test." });
  });
  await page.goto("/Lycium/catalog/");
  await page.getByRole("button", { name: "More options" }).click();
  await page.getByRole("button", { name: "Sign in or create account" }).click();
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await expect.poll(() => authorizationUrl?.searchParams.get("provider")).toBe("google");
  expect(new URL(authorizationUrl!.searchParams.get("redirect_to")!).pathname).toBe("/Lycium/catalog");
  expect(authorizationUrl!.searchParams.get("code_challenge_method")).toBe("s256");
});
