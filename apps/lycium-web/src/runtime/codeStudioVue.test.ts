import { describe, expect, it } from "vitest";
import { compileVueComponent } from "./codeStudioVue";

describe("Vue SFC compilation", () => {
  it("compiles script setup, template and scoped styles", async () => {
    const result = await compileVueComponent('<script setup>import { ref } from "vue"; const count = ref(0)</script><template><button @click="count++">{{ count }}</button></template><style scoped>button { color: red }</style>', "src/Counter.vue");
    expect(result.code).toContain("count");
    expect(result.code).toContain("export default");
    expect(result.styles).toContain("[data-v-");
  });
  it("rejects unsupported external blocks", async () => {
    await expect(compileVueComponent('<template src="./external.html"></template>', "Bad.vue")).rejects.toThrow("External SFC");
  });
});
