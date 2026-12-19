import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("public Git clone uses smart HTTP without replacing the current project", async ({ page }) => {
  test.setTimeout(90_000);
  const root = mkdtempSync(join(tmpdir(), "studio-git-"));
  const repo = join(root, "demo.git");
  mkdirSync(repo);
  const git = (...args: string[]) => execFileSync("git", args, { cwd: repo, stdio: "pipe" });
  git("init", "-b", "main"); git("config", "user.name", "Fixture"); git("config", "user.email", "fixture@example.org");
  writeFileSync(join(repo, "index.html"), "<h1>Cloned document</h1>"); git("add", "."); git("commit", "-m", "Fixture");
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const chunks: Buffer[] = [];
    req.on("data", chunk => chunks.push(Buffer.from(chunk)));
    req.on("end", () => {
      try {
        const output = execFileSync("git", ["http-backend"], { input: Buffer.concat(chunks), env: { ...process.env,
          GIT_PROJECT_ROOT: root, GIT_HTTP_EXPORT_ALL: "1", PATH_INFO: "/demo.git/.git" + url.pathname.replace(/^\/demo\.git/, ""),
          QUERY_STRING: url.search.slice(1), REQUEST_METHOD: req.method, CONTENT_TYPE: req.headers["content-type"] ?? "", CONTENT_LENGTH: String(Buffer.concat(chunks).length) } });
        const split = output.indexOf("\r\n\r\n");
        if (split < 0) throw new Error("Invalid CGI response");
        for (const line of output.subarray(0, split).toString().split("\r\n")) {
          const colon = line.indexOf(":"); if (colon > 0) res.setHeader(line.slice(0, colon), line.slice(colon + 1).trim());
        }
        res.end(output.subarray(split + 4));
      } catch { res.statusCode = 500; res.end(); }
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No fixture server");
  try {
    await page.route("https://git-fixture.example.org/demo.git/**", async route => {
      const request = route.request();
      const url = new URL(request.url());
      const response = await page.request.fetch(`http://127.0.0.1:${address.port}${url.pathname}${url.search}`, {
        method: request.method(), headers: request.headers(), ...(request.postDataBuffer() ? { data: request.postDataBuffer()! } : {}) });
      await route.fulfill({ response, headers: { ...response.headers(), "access-control-allow-origin": "*" } });
    });
    await page.goto("/Lycium/utilities/code-playground");
    await page.getByRole("button", { name: "Advanced", exact: true }).click();
    await page.getByRole("button", { name: "Git", exact: true }).click();
    const panel = page.getByRole("region", { name: "Local Git" });
    await panel.getByText("Clone public repository").click();
    await panel.getByLabel("Public repository URL").fill("https://git-fixture.example.org/demo.git");
    page.once("dialog", dialog => dialog.accept());
    await panel.getByRole("button", { name: "Clone into new project" }).click();
    await expect(page.getByRole("combobox", { name: "Select project" })).toContainText("Cloned repository", { timeout: 60_000 });
    await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Cloned document" })).toBeVisible();
    writeFileSync(join(repo, "index.html"), "<h1>Updated remote document</h1>");
    git("add", "."); git("commit", "-m", "Update fixture");
    await page.getByRole("button", { name: "Git", exact: true }).click();
    page.once("dialog", dialog => dialog.accept());
    await panel.getByRole("button", { name: "Fetch public origin" }).click();
    await expect(panel.getByRole("status")).toContainText("Public origin fetched");
    page.once("dialog", dialog => dialog.accept());
    await panel.getByRole("button", { name: "Pull public origin" }).click();
    await expect(panel.getByRole("status")).toContainText("Public origin pulled");
    await expect(page.frameLocator('iframe[title="Code Studio Preview"]').getByRole("heading", { name: "Updated remote document" })).toBeVisible();
  } finally { server.close(); rmSync(root, { recursive: true, force: true }); }
});
