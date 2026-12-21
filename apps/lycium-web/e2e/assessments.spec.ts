import { expect, test } from "@playwright/test";

const atomAssessment = {
  format: "lycium-assessment", version: 1, id: "embedded-atom-assessment", revision: 1,
  title: "Atomic identity", description: "Identify an element from its particles.",
  grading: "graded", passingScore: 70, completionPolicy: "all_tasks",
  tasks: [{
    id: "carbon-12", type: "atom", title: "Construct carbon-12", instructions: "Build a neutral carbon-12 atom.",
    initialDocument: { version: 1, protons: 0, neutrons: 0, electrons: 0, orbitals: [], orbitalSource: "generated" },
    requirements: { protons: 6, neutrons: 6, electrons: 6, elementSymbol: "C", massNumber: 12, charge: 0, requireGroundState: true },
  }],
};

test("AI artifact authoring requires sign-in while local document creation stays available", async ({ page }) => {
  let authoringRequests = 0;
  page.on("request", request => { if (request.url().includes("/v1/authoring/")) authoringRequests += 1; });
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  const navigationButton = page.getByRole("button", { name: "Open navigation" });
  const mobileNavigation = await navigationButton.isVisible();
  if (mobileNavigation) await navigationButton.click();
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Assessments" })).toHaveAttribute("aria-current", "page");
  if (mobileNavigation) await page.keyboard.press("Escape");
  await expect(page.locator(".app-root.assessment-workspace > .top-bar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Generate assessment with AI" })).toBeDisabled();
  await expect(page.getByLabel("Loading assessments")).toHaveCount(0);
  await page.getByRole("button", { name: "New assessment" }).click();
  await expect(page.getByLabel("Assessment title")).toBeVisible();
  expect(authoringRequests).toBe(0);

  await page.goto("/Lycium/tools/slideshow");
  await expect(page.getByRole("button", { name: "Generate presentation with AI" })).toBeDisabled();
  expect(authoringRequests).toBe(0);
});

test("the public SAT library grades an original section sampler and shows explanations", async ({ page }) => {
  test.setTimeout(60_000);
  let questionChunkRequests = 0;
  page.on("request", request => { if (request.url().includes("/assessment-bank/v1/questions/")) questionChunkRequests += 1; });
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT and ACT preparation" })).toBeVisible();
  await expect.poll(() => questionChunkRequests).toBe(0);
  await page.locator(".exam-prep-product").first().getByRole("button", { name: /Math.*Original skill sampler/ }).click();
  await expect.poll(() => questionChunkRequests).toBe(1);
  await expect(page.getByRole("heading", { name: "SAT Math practice" })).toBeVisible();
  const attempt = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-exam-prep-active-v1:anonymous") ?? "null"));
  expect(attempt?.form?.questions).toHaveLength(4);
  for (const item of attempt.form.questions) {
    const question = page.locator(`[data-question-id="${item.id}"]`);
    if (item.type === "numeric-entry") await question.getByRole("spinbutton").fill(String(item.answer));
    else await question.locator(`input[value="${item.optionIds[item.answer]}"]`).check();
  }
  await page.getByRole("button", { name: "Submit sampler" }).click();
  await expect(page.getByRole("heading", { name: "Practice result: 4 of 4" })).toBeVisible();
  await expect(page.getByText("Raw accuracy: 100%.")).toBeVisible();
  await expect(page.getByText(attempt.form.questions[0].explanation)).toBeVisible();
  await page.getByRole("button", { name: "Back to library" }).click();
  await expect(page.getByRole("heading", { name: "Skill review" })).toBeVisible();
  const skill = attempt.form.questions[0].skill;
  const skillCount = attempt.form.questions.filter((question: { skill: string }) => question.skill === skill).length;
  const skillRow = page.locator(".exam-prep-skill-row").filter({ has: page.getByText(skill, { exact: true }) });
  await expect(skillRow).toContainText(`${skillCount}/${skillCount} correct`);
});

test("a learner completes the full SAT preview, recovers it, reviews results, and starts targeted practice", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Full-length acceptance runs once in desktop Chromium.");
  test.setTimeout(120_000);
  await page.clock.install({ time: new Date("2026-12-13T10:00:00.000Z") });
  const manifestResponse = page.waitForResponse(response => response.url().includes("/assessment-bank/v1/manifest.json"));
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT and ACT preparation" })).toBeVisible();
  expect((await manifestResponse).ok()).toBe(true);
  const launch = page.getByRole("button", { name: "Start full SAT preview" });
  await expect(launch).toBeEnabled();
  await launch.click();
  await expect(page.getByRole("heading", { name: /Reading and Writing · Module 1/ })).toBeVisible();

  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem("lycium-full-length-exam-active-v1:anonymous") ?? "null"));
  let run = await saved();
  expect(run?.form?.questionCount).toBe(98);
  const answerCurrent = async (questionIndex: number) => {
    const current = run.form.modules[run.moduleIndex].questions[questionIndex];
    const question = page.locator(`[data-question-id="${current.id}"]`);
    if (current.type === "numeric-entry") await question.getByRole("spinbutton").fill(String(current.answer));
    else await question.locator(`input[value="${current.optionIds[current.answer]}"]`).check();
  };
  await answerCurrent(0);
  await page.getByRole("button", { name: "Mark for review" }).click();
  await page.getByRole("button", { name: /Question 2,/ }).click();
  run = await saved();
  await answerCurrent(1);
  const secondQuestionId = run.form.modules[0].questions[1].id;
  const secondCorrectOptionId = run.form.modules[0].questions[1].optionIds?.[run.form.modules[0].questions[1].answer];

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Reading and Writing · Module 1/ })).toBeVisible();
  await expect(page.locator(`[data-question-id="${secondQuestionId}"] input[value="${secondCorrectOptionId}"]`)).toBeChecked();
  await expect(page.getByRole("button", { name: /Question 1, answered, flagged for review/ })).toBeVisible();
  await page.getByRole("button", { name: /Question 1, answered, flagged for review/ }).click();
  await expect(page.getByRole("button", { name: "Remove review flag" })).toBeVisible();
  await page.getByRole("button", { name: /Question 2, answered/ }).click();

  await page.clock.fastForward(32 * 60 * 1000);
  await expect(page.getByRole("heading", { name: /Reading and Writing · Module 2/ })).toBeVisible();
  await page.clock.fastForward(32 * 60 * 1000);
  await expect(page.getByRole("heading", { name: "You have a break" })).toBeVisible();
  await page.getByRole("button", { name: /Continue to Math · Module 1/ }).click();
  await page.clock.fastForward(35 * 60 * 1000);
  await expect(page.getByRole("heading", { name: /Math · Module 2/ })).toBeVisible();
  await page.clock.fastForward(35 * 60 * 1000);
  await expect(page.getByRole("heading", { name: "Practice result: 2 of 98" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Performance by domain" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Missed" })).toBeVisible();
  await page.getByRole("button", { name: "Unanswered" }).click();
  await expect(page.getByText("Correct answer:").first()).toBeVisible();
  await page.getByRole("button", { name: "All questions" }).click();
  await page.getByRole("button", { name: "Practice this skill" }).first().click();
  await expect(page.getByRole("heading", { name: /skill practice/ })).toBeVisible();
});

test("a learner completes the full Enhanced ACT core preview under its section timers", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "Full-length acceptance runs once in desktop Chromium.");
  test.setTimeout(90_000);
  await page.clock.install({ time: new Date("2026-12-13T10:00:00.000Z") });
  const manifestResponse = page.waitForResponse(response => response.url().includes("/assessment-bank/v1/manifest.json"));
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT and ACT preparation" })).toBeVisible();
  expect((await manifestResponse).ok()).toBe(true);
  await expect(page.getByText(/Optional Science adds 40 questions and 40 minutes/)).toBeVisible();
  const launch = page.getByRole("button", { name: "Start full ACT preview" });
  await expect(launch).toBeEnabled();
  await launch.click();
  await expect(page.getByRole("heading", { name: "English" })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-full-length-exam-active-v1:anonymous") ?? "null"));
  expect(saved?.form?.questionCount).toBe(131);
  expect(saved?.form?.modules.map((module: { questionCount: number }) => module.questionCount)).toEqual([50, 45, 36]);
  await page.clock.fastForward(35 * 60 * 1000);
  await expect(page.getByRole("heading", { name: "Mathematics" })).toBeVisible();
  await page.clock.fastForward(50 * 60 * 1000);
  await expect(page.getByRole("heading", { name: "Reading" })).toBeVisible();
  await page.clock.fastForward(40 * 60 * 1000);
  await expect(page.getByRole("heading", { name: "Practice result: 0 of 131" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Performance by domain" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Skills to practice" })).toBeVisible();
});

test("an interrupted section sampler restores answers and displayed option order", async ({ page }) => {
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT and ACT preparation" })).toBeVisible();
  await page.locator(".exam-prep-product").first().getByRole("button", { name: /Math.*Original skill sampler/ }).click();
  await expect(page.getByRole("heading", { name: "SAT Math practice" })).toBeVisible();

  const firstQuestion = page.locator(".exam-prep-question").filter({ has: page.locator('fieldset input[type=radio]') }).first();
  const questionId = await firstQuestion.getAttribute("data-question-id");
  const displayedOptions = await firstQuestion.locator("fieldset label span").allTextContents();
  const chosenOption = firstQuestion.locator("fieldset input[type=radio]").nth(1);
  const chosenOptionId = await chosenOption.getAttribute("value");
  if (!questionId || !chosenOptionId) throw new Error("The selected practice question must expose stable question and option IDs.");
  await chosenOption.check();

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT Math practice" })).toBeVisible();
  const restoredQuestion = page.locator(`.exam-prep-question[data-question-id="${questionId}"]`);
  await expect(restoredQuestion.locator("fieldset label span")).toHaveText(displayedOptions);
  await expect(restoredQuestion.locator(`input[value="${chosenOptionId}"]`)).toBeChecked();
  await expect(page.getByRole("button", { name: "Submit sampler" })).toBeVisible();
});

test("a missed item starts practice focused on that question's skill", async ({ page }) => {
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT and ACT preparation" })).toBeVisible();
  await page.locator(".exam-prep-product").first().getByRole("button", { name: /Reading and Writing.*Original skill sampler/ }).click();
  await expect(page.getByRole("heading", { name: "SAT Reading and Writing practice" })).toBeVisible();
  const firstQuestion = page.locator(".exam-prep-question").first();
  await firstQuestion.locator("fieldset label:not(.is-correct-answer) input").first().check();
  await page.getByRole("button", { name: "Submit sampler" }).click();
  const practiceButton = page.getByRole("button", { name: /^Practice / }).first();
  const practiceLabel = await practiceButton.innerText();
  const skill = practiceLabel.replace(/^Practice\s+/, "");
  await practiceButton.click();
  await expect(page.getByRole("heading", { name: new RegExp(`${skill} skill practice`) })).toBeVisible();
  await expect(page.locator(".exam-prep-question-heading span").nth(1)).toContainText(skill);
});

test("skill review aggregates restored attempts after question content is unloaded", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => localStorage.setItem("lycium-exam-prep-history-v1:anonymous", JSON.stringify([{
    form: { id: "account-synced-sat-math", revision: 1, blueprintId: "sat-digital-current", framework: "sat", section: "sat-math", title: "SAT Math practice", questions: [], stimuli: [], displayedOptionIdsByQuestionId: {}, repeatedQuestionCount: 0, notice: "Restored account attempt." },
    responses: {}, startedAt: "2026-12-12T10:00:00.000Z", submittedAt: "2026-12-12T10:10:00.000Z", score: 1, maxScore: 2,
    historyAnswers: [
      { questionId: "sat-math-001", questionRevision: 1, response: "6", skill: "linear-equations-in-one-variable", domain: "algebra", correct: true },
      { questionId: "sat-math-002", questionRevision: 1, response: "wrong", skill: "linear-equations-in-one-variable", domain: "algebra", correct: false },
    ],
  }])));
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "SAT and ACT preparation" })).toBeVisible();
  const linearSkillRow = page.locator(".exam-prep-skill-row").filter({ hasText: "linear-equations-in-one-variable" });
  await expect(linearSkillRow).toContainText("1/2 correct");
  await linearSkillRow.getByRole("button", { name: "Practice skill" }).click();
  await expect(page.getByRole("heading", { name: /Generated practice/ })).toBeVisible();
  await expect(page.locator(".exam-prep-question")).toHaveCount(4);
});

test("authors, saves, and completes a standalone Atom Studio practical", async ({ page }) => {
  await page.goto("/Lycium/assessments");
  await page.getByRole("button", { name: "New assessment" }).click();
  await page.getByRole("button", { name: "Remove" }).click();
  await page.getByRole("button", { name: "Atom Studio task" }).click();
  await page.getByLabel("Assessment title").fill("Carbon-12 practical");
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status")).toContainText("Saved revision 2");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Carbon-12 practical" })).toBeVisible();

  const atom = page.frameLocator('iframe[title="Atom Studio practical assessment"]');
  for (let index = 0; index < 6; index += 1) {
    await atom.getByRole("button", { name: "Add proton" }).click();
    await atom.getByRole("button", { name: "Add neutron" }).click();
    await atom.getByRole("button", { name: "Add electron" }).click();
  }
  await page.getByRole("button", { name: "Check configuration" }).click();
  await expect(page.getByRole("heading", { name: "Assessment complete" })).toBeVisible();
  await expect(page.getByText(/Self-study score: 1\/1 · 100%/)).toBeVisible();
  await expect(page.getByText(/not an independently verified academic grade/)).toBeVisible();
});

test("the public assessment embed route loads a versioned document and nested Atom Studio", async ({ page }) => {
  const hostHtml = `<!doctype html><html><body><script>
    const assessment = ${JSON.stringify(atomAssessment)};
    const frame = document.createElement('iframe');
    frame.title = 'Embedded assessment test'; frame.src = '/Lycium/embed/assessment/'; frame.style.width = '100%'; frame.style.height = '800px';
    window.addEventListener('message', event => {
      if (event.source !== frame.contentWindow) return;
      if (event.data?.type === 'ready') frame.contentWindow.postMessage({ protocol: 1, type: 'initialize', applicationId: 'assessment', config: { assessmentDocument: assessment }, permissions: { allowInteraction: true, allowAssistance: false }, theme: 'light' }, window.location.origin);
      if (event.data?.type === 'completed') window.__assessmentComplete = true;
    });
    window.loadAssessment = document => frame.contentWindow.postMessage({ protocol: 1, type: 'initialize', applicationId: 'assessment', config: { assessmentDocument: document }, permissions: { allowInteraction: true, allowAssistance: false }, theme: 'light' }, window.location.origin);
    document.body.append(frame);
  </script></body></html>`;
  await page.route("**/__assessment_host.html", route => route.fulfill({ status: 200, contentType: "text/html", body: hostHtml }));
  await page.goto("/Lycium/__assessment_host.html");

  const assessment = page.frameLocator('iframe[title="Embedded assessment test"]');
  await expect(assessment.getByRole("heading", { name: "Atomic identity" })).toBeVisible();
  const atom = assessment.frameLocator('iframe[title="Atom Studio practical assessment"]');
  await expect(atom.getByRole("button", { name: "Add proton" })).toBeVisible();

  const assignmentDocument = {
    format: "lycium-assessment", version: 1, id: "embedded-response-assignment", revision: 1,
    title: "Short response", description: "", grading: "ungraded", completionPolicy: "all_tasks",
    tasks: [{ id: "response", type: "response", title: "Explain", instructions: "Write an explanation.", prompt: "Why does proton count identify an element?", required: true }],
  };
  await page.evaluate(document => (window as Window & { loadAssessment: (value: unknown) => void }).loadAssessment(document), assignmentDocument);
  const assignment = page.frameLocator('iframe[title="Embedded assessment test"]');
  await expect(assignment.getByRole("heading", { name: "Short response" })).toBeVisible();
  await assignment.getByLabel("Your response").fill("The proton count is the atomic number and defines the element.");
  await assignment.locator("main.assessment-embedded-shell").evaluate(element => { element.scrollTop = element.scrollHeight; });
  await assignment.getByRole("button", { name: "Submit response" }).click();
  await expect(assignment.getByRole("heading", { name: "Assignment complete" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => (window as Window & { __assessmentComplete?: boolean }).__assessmentComplete === true)).toBe(true);
});

test("generated mathematics practice saves and restores exact instances", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /Solve a one-variable linear equation/i }).click();
  await expect(page.locator(".exam-prep-question")).toHaveCount(4);
  const answer = page.getByLabel("Your answer").first();
  await answer.fill("3");
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-exam-prep-active-v1:anonymous")!));
  expect(before.form.questions[0].procedural.familyRevision).toBe(1);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByLabel("Your answer").first()).toHaveValue("3");
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-exam-prep-active-v1:anonymous")!));
  expect(after.form.questions).toEqual(before.form.questions);
  await page.getByRole("button", { name: "Submit sampler" }).click();
  await expect(page.getByText("Practice result:", { exact: false })).toBeVisible();
  await expect(page.locator(".exam-prep-explanation")).toHaveCount(4);
  await page.getByRole("button", { name: "Practice again" }).click();
  await expect(page.locator(".exam-prep-question")).toHaveCount(4);
  const fresh = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-exam-prep-active-v1:anonymous")!));
  expect(fresh.form.id).not.toBe(before.form.id);
});

test("authors can preview and grade a published generated task", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "New assessment" }).click();
  await page.getByRole("button", { name: "Generated question" }).click();
  await expect(page.getByLabel("Question family")).toBeVisible();
  await page.getByRole("button", { name: "Preview another instance" }).click();
  await expect(page.getByText("Worked solution:", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved revision");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  await page.getByLabel("Numeric answer").fill("0");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByText(/Review your answer|Correct\./)).toBeVisible();
});


test("ACT Science can be included and Writing drafts recover", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Include optional Science").check();
  await page.getByRole("button", { name: "Start full ACT preview" }).click();
  await expect(page.getByRole("heading", { name: "English" })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lycium-full-length-exam-active-v1:anonymous")!));
  expect(saved.form.questionCount).toBe(171);
  expect(saved.form.modules.at(-1).section).toBe("science");
  await page.getByRole("button", { name: "Save and leave" }).click();
  await page.locator(".exam-prep-product").nth(1).getByRole("button", { name: /Writing \(optional\)/ }).click();
  await page.getByRole("button", { name: "Start timed essay" }).click();
  await page.getByLabel("Your essay").fill("My position is supported by the following example.");
  await page.reload({ waitUntil: "domcontentloaded" });
  // A saved full exam opens on reload, so return to the library first.
  await expect(page.getByRole("button", { name: "Save and leave" })).toBeVisible();
  await page.getByRole("button", { name: "Save and leave" }).click();
  await page.locator(".exam-prep-product").nth(1).getByRole("button", { name: /Writing \(optional\)/ }).click();
  await expect(page.getByLabel("Your essay")).toHaveValue("My position is supported by the following example.");
  await page.getByRole("button", { name: "Submit essay and review rubric" }).click();
  await expect(page.getByText("Self-review rubric")).toBeVisible();
});

test("authors and learners can use carried-forward multipart credit", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/Lycium/assessments", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "New assessment" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Multipart problem" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page.getByRole("status").last()).toContainText("Saved revision");
  await page.getByRole("button", { name: "Preview", exact: true }).click();
  const answers = page.getByLabel("Numeric answer");
  await answers.nth(0).fill("2");
  await answers.nth(1).fill("10");
  await page.getByRole("button", { name: "Check multipart answers" }).click();
  await expect(page.getByText(/method-credit/)).toBeVisible();
});
