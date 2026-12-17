import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const guard = fileURLToPath(new URL("./check-seed-content.mjs", import.meta.url));
const courses = fileURLToPath(new URL("../apps/lycium-web/src/courseData/", import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "lycium-seed-guard-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "apps/lycium-web/src/courseData");
  mkdirSync(join(dir, "programs"), { recursive: true });
  for (const file of ["localCourses.ts", "persistentDemoCourse.json", "programs/index.ts", "supabaseCourseRepository.ts", "supabaseCourseRepository.test.ts", "persistentDemoCourse.test.ts"]) {
    copyFileSync(join(courses, file), join(dir, file));
  }
  return {
    change: (file, edit) => {
      const path = join(dir, file);
      writeFileSync(path, edit(readFileSync(path, "utf8")));
    },
    write: (file, value) => writeFileSync(join(dir, file), value),
    run: () => spawnSync(process.execPath, [guard], { cwd: root, encoding: "utf8" }),
  };
}

test("accepts the existing review-only JSON sample and course adapter", t => {
  const { run } = fixture(t);
  assert.equal(run().status, 0);
});

test("rejects extra local entries and promotion of the review sample", t => {
  const extra = fixture(t);
  extra.change("localCourses.ts", source => source.replace("}];", '}, { key: "extra" }];'));
  assert.match(extra.run().stderr, /must keep local course catalog seeds empty/);
  const promoted = fixture(t);
  promoted.change("localCourses.ts", source => source.replace("ready_for_review", "published"));
  assert.equal(promoted.run().status, 1);
});

test("rejects a non-artifact sample and a new TypeScript course seed", t => {
  const { change, write, run } = fixture(t);
  change("persistentDemoCourse.json", () => '{"title":"not an artifact"}');
  write("unapprovedCourse.ts", "export const unapprovedCourse = {};");
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /local course catalog seeds/);
  assert.match(result.stderr, /unapprovedCourse\.ts/);
});

test("still rejects program seeds while accepting an empty course catalog", t => {
  const { write, run } = fixture(t);
  write("localCourses.ts", "export const localCourses: CourseEntry[] = [];");
  assert.equal(run().status, 0);
  write("programs/index.ts", 'export const localPrograms: LyciumProgram[] = [{ id: "extra" }];');
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /local program catalog seeds/);
});
