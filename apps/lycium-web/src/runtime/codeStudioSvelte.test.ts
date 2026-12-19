import { expect, it } from "vitest";
import { compileSvelteComponent } from "./codeStudioSvelte";

it("compiles reactive Svelte components and rejects invalid syntax", async () => {
  const result = await compileSvelteComponent("<script>let count = $state(0)</script><button onclick={() => count++}>{count}</button>", "Counter.svelte");
  expect(result.code).toContain("svelte/internal");
  await expect(compileSvelteComponent("<script>let =</script>", "Bad.svelte")).rejects.toThrow();
});
