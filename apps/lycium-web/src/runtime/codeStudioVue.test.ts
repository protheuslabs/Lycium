import { describe, expect, it } from "vitest";
import { compileVueComponent } from "./codeStudioVue";

describe("Vue SFC compilation", () => {
  it("compiles script setup, template and scoped styles", async () => {
    const result = await compileVueComponent('<script setup>import { ref } from "vue"; const count = ref(0)</script><template><button @click="count++">{{ count }}</button></template><style scoped>button { color: red }</style>', "src/Counter.vue");
    expect(result.code).toContain("count");
    expect(result.code).toContain("export default");
    expect(result.styles).toContain("[data-v-");
  });
  it("resolves project-local template and style blocks", async () => {
    const blocks: Record<string, string> = { "./view.html": "<p>Hello</p>", "./view.css": "p { color: red }" };
    const result = await compileVueComponent('<template src="./view.html"></template><style scoped src="./view.css"></style>', "View.vue", path => blocks[path]);
    expect(result.code).toContain("Hello");
    expect(result.styles).toContain("color: red");
    expect(result.styles).toContain("[data-v-");
  });
  it("rejects missing blocks and external scripts", async () => {
    await expect(compileVueComponent('<template src="./external.html"></template>', "Bad.vue")).rejects.toThrow("not found");
    await expect(compileVueComponent('<script src="./external.js"></script>', "Bad.vue")).rejects.toThrow("External scripts");
  });
});
