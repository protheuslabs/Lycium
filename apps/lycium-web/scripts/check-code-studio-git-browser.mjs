import { build } from "esbuild";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

// Exercise the actual browser bundle and IndexedDB without starting Next.js.
const bundle = await build({
  stdin: { contents: "import { openStudioGit } from './src/runtime/codeStudioGit'; window.openStudioGit = openStudioGit;", resolveDir: process.cwd() },
  bundle: true, platform: "browser", format: "iife", write: false,
});
const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.route("https://git-check.invalid/**", route => route.fulfill(route.request().url().endsWith("/bundle.js")
    ? { contentType: "application/javascript", body: Buffer.from(bundle.outputFiles[0].contents) }
    : { contentType: "text/html", body: '<script src="/bundle.js"></script>' }));
  await page.goto("https://git-check.invalid/");
  const result = await page.evaluate(async () => {
    const project = { id: "archive-a", name: "Archive", packages: [], files: [{ id: "a", name: "src/main.js", lang: "js", content: "console.log(42)" }] };
    const original = await window.openStudioGit(project);
    await original.sync(project);
    await original.stage(["src/main.js"]);
    await original.commit("Initial", { name: "Example", email: "example@example.org" });
    const bytes = await original.exportRepository();
    const restored = await window.openStudioGit({ ...project, id: "archive-b" });
    await restored.importRepository(new File([bytes], "repo.zip"));
    const tree = await restored.readWorkingTree(project);
    let overwriteRejected = false;
    try { await restored.importRepository(new File([bytes], "repo.zip")); } catch { overwriteRejected = true; }
    return { message: (await restored.log())[0].commit.message.trim(), content: tree.files[0].content, overwriteRejected };
  });
  assert.deepEqual(result, { message: "Initial", content: "console.log(42)", overwriteRejected: true });
  console.log("Code Studio browser Git archive round trip passed.");
} finally {
  await browser.close();
}
