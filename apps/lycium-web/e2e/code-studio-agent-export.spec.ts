import { expect, test } from "@playwright/test";
import { strFromU8, unzipSync } from "fflate";
import { grantCodeStudioPermissions } from "./code-studio-permissions";

test("agent exports an authorized portable source archive", async ({ page }) => {
  await page.goto("/Lycium/utilities/code-playground");
  await page.getByRole("button", { name: "Advanced", exact: true }).click();
  await grantCodeStudioPermissions(page, ["read"]);
  const denied = await page.evaluate(() => window.lyciumCodeStudio!.invoke("exportSource", {}));
  expect(denied).toMatchObject({ ok: false, error: { code: "PERMISSION_DENIED" } });
  await grantCodeStudioPermissions(page, ["read", "write", "export"]);
  const written = await page.evaluate(async () => {
    const api = window.lyciumCodeStudio!;
    await api.invoke("mkdir", { path: "nested" });
    return api.invoke("write", { path: "nested/example.js", content: "export const answer = 42;" });
  });
  expect(written.ok).toBe(true);
  const reply = await page.evaluate(() => window.lyciumCodeStudio!.invoke("exportSource", {}));
  expect(reply.ok).toBe(true);
  if (!reply.ok) throw new Error(reply.error.message);
  const archive = reply.value as { data: string; mediaType: string };
  expect(archive.mediaType).toBe("application/zip");
  const entries = unzipSync(Uint8Array.from(atob(archive.data), char => char.charCodeAt(0)));
  expect(strFromU8(entries["nested/example.js"]!)).toBe("export const answer = 42;");
});
