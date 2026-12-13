#!/usr/bin/env node
import { readFile, readdir, mkdir, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const repoRoot = fileURLToPath(new URL("../../../../", import.meta.url));
const schemaRoot = join(repoRoot, "packages/contracts/schemas");
const sourceRoot = join(repoRoot, "assessment-bank/v1");
const publicRoot = join(repoRoot, "apps/lycium-web/public/assessment-bank/v1");
const readJson = async path => JSON.parse(await readFile(path, "utf8"));
const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });

async function makeValidator() {
  for (const name of ["lycium-assessment-question-v1.schema.json", "lycium-assessment-stimulus-v1.schema.json"]) {
    const schema = await readJson(join(schemaRoot, name));
    ajv.addSchema(schema, schema.$id);
  }
  return ajv.compile(await readJson(join(schemaRoot, "lycium-assessment-question-batch-v1.schema.json")));
}

async function makeProceduralValidator() {
  return ajv.compile(await readJson(join(schemaRoot, "lycium-assessment-procedural-family-batch-v1.schema.json")));
}

function validateProceduralBatch(batch, validator) {
  if (!validator(batch)) return (validator.errors ?? []).map(error => `schema ${error.instancePath || "/"}: ${error.message}`);
  const ids = new Set();
  const errors = [];
  for (const family of batch.families) {
    if (ids.has(family.id)) errors.push(`${family.id}: duplicate procedural family ID`);
    ids.add(family.id);
  }
  return errors;
}

async function sectionFiles(root) {
  const files = [];
  async function walk(folder) {
    let entries;
    try { entries = await readdir(folder, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.name.endsWith(".json") && entry.name !== "manifest.json") files.push({ path, document: await readJson(path) });
    }
  }
  await walk(join(root, "questions"));
  return files;
}

async function candidateFiles() {
  const files = [];
  async function walk(folder) {
    let entries;
    try { entries = await readdir(folder, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.name.endsWith(".json")) files.push({ path, batch: await readJson(path) });
    }
  }
  await walk(join(repoRoot, "assessment-bank/candidates"));
  return files;
}

async function validateBatch(batch, validator) {
  const errors = [];
  if (!validator(batch)) return (validator.errors ?? []).map(error => `schema ${error.instancePath || "/"}: ${error.message}`);
  const stimuli = new Set((batch.stimuli ?? []).map(item => `${item.id}@${item.revision}`));
  const latestQuestionRevision = new Map();
  const latestStimulusRevision = new Map();
  for (const section of await sectionFiles(sourceRoot)) {
    for (const question of section.document.questions ?? []) latestQuestionRevision.set(question.id, Math.max(latestQuestionRevision.get(question.id) ?? 0, question.revision));
    for (const item of section.document.stimuli ?? []) {
      stimuli.add(`${item.id}@${item.revision}`);
      latestStimulusRevision.set(item.id, Math.max(latestStimulusRevision.get(item.id) ?? 0, item.revision));
    }
  }
  const questionKeys = new Set();
  const prompts = new Map();
  const stimulusKeys = new Set();
  const publishedPrompts = new Map();
  for (const section of await sectionFiles(sourceRoot)) {
    for (const question of section.document.questions ?? []) {
      if (question.publicationStatus !== "published") continue;
      const prompt = question.interaction?.prompt?.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (prompt) publishedPrompts.set(prompt, question.id);
    }
  }
  for (const item of batch.stimuli ?? []) {
    const key = `${item.id}@${item.revision}`;
    if (stimulusKeys.has(key)) errors.push(`${key}: duplicate stimulus revision in batch`);
    stimulusKeys.add(key);
    if (item.revision <= (latestStimulusRevision.get(item.id) ?? 0)) errors.push(`${key}: revision must advance beyond the published history`);
  }
  for (const question of batch.questions ?? []) {
    const key = `${question.id}@${question.revision}`;
    if (questionKeys.has(key)) errors.push(`${key}: duplicate question revision`);
    questionKeys.add(key);
    if (question.revision <= (latestQuestionRevision.get(question.id) ?? 0)) errors.push(`${key}: revision must advance beyond the published history`);
    if (question.stimulusId && !stimuli.has(`${question.stimulusId}@${question.stimulusRevision}`)) errors.push(`${key}: unknown stimulus ${question.stimulusId}@${question.stimulusRevision}`);
    const prompt = question.interaction?.prompt?.toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const previous = prompts.get(prompt);
    if (previous && previous !== question.id) errors.push(`${key}: normalized prompt duplicates ${previous}`);
    const publishedPrevious = publishedPrompts.get(prompt);
    if (publishedPrevious && publishedPrevious !== question.id) errors.push(`${key}: normalized prompt duplicates published question ${publishedPrevious}`);
    prompts.set(prompt, question.id);
    if (question.interaction?.type === "single-choice") {
      const options = question.interaction.options ?? [];
      const ids = options.map(option => option.id);
      const texts = options.map(option => option.text.trim().toLocaleLowerCase());
      const rationales = question.interaction.distractorRationales.map(item => item.optionId);
      if (new Set(ids).size !== ids.length) errors.push(`${key}: option IDs must be unique`);
      if (new Set(texts).size !== texts.length) errors.push(`${key}: option text must be distinct`);
      if (!ids.includes(question.interaction.answerOptionId)) errors.push(`${key}: answerOptionId must identify an available option`);
      const requiredRationales = ids.filter(id => id !== question.interaction.answerOptionId);
      if (new Set(rationales).size !== rationales.length || rationales.some(id => !requiredRationales.includes(id)) || requiredRationales.some(id => !rationales.includes(id))) errors.push(`${key}: every incorrect option needs exactly one distractor rationale`);
    }
    if (question.publicationStatus === "published" && !["approved", "independently-checked", "legacy-unverified"].includes(question.review.status)) errors.push(`${key}: published questions must be approved, independently-checked, or explicitly marked legacy-unverified`);
  }
  return errors;
}

function inventory(sections) {
  const questions = sections.flatMap(section => section.document.questions ?? []);
  const stimuli = new Map(sections.flatMap(section => (section.document.stimuli ?? []).map(item => [`${item.id}@${item.revision}`, item])));
  const published = questions.filter(question => question.publicationStatus === "published");
  return {
    generatedAt: new Date().toISOString(),
    publishedFixedQuestions: published.length,
    retainedQuestionRevisions: questions.length,
    retiredQuestions: questions.filter(question => question.publicationStatus === "retired").length,
    distinctQuestionFamilies: new Set(published.map(question => question.familyId)).size,
    proceduralFamilies: 0,
    validatedGeneratedInstances: 0,
    distinctStimuli: stimuli.size,
    stimulusBasedQuestions: published.filter(question => question.stimulusId).length,
    editorialApprovedQuestions: published.filter(question => question.review.status === "approved").length,
    independentlyCheckedQuestions: published.filter(question => question.review.status === "independently-checked").length,
    aiEditorialReviewedQuestions: published.filter(question => question.review.history.some(item => item.action === "editorial-approval" && item.reviewerType === "ai-editorial")).length,
    automatedValidationQuestions: published.filter(question => question.review.status === "structurally-validated").length,
    legacyUnverifiedQuestions: published.filter(question => question.review.status === "legacy-unverified").length,
    awaitingEditorialReview: questions.filter(question => question.publicationStatus !== "retired" && question.review.status === "editorial-review-required").length,
    draftQuestions: questions.filter(question => question.publicationStatus === "draft").length,
    sections: [...new Set(published.map(question => `${question.framework}/${question.section}`))].sort().map(key => {
      const [framework, section] = key.split("/");
      const sectionQuestions = questions.filter(question => question.framework === framework && question.section === section && question.publicationStatus !== "retired");
      return {
        framework, section,
        published: published.filter(question => question.framework === framework && question.section === section).length,
        editorialApproved: sectionQuestions.filter(question => question.publicationStatus === "published" && question.review.status === "approved").length,
        independentlyChecked: sectionQuestions.filter(question => question.publicationStatus === "published" && question.review.status === "independently-checked").length,
        aiEditorialReviewed: sectionQuestions.filter(question => question.publicationStatus === "published" && question.review.history.some(item => item.action === "editorial-approval" && item.reviewerType === "ai-editorial")).length,
        awaitingEditorialReview: sectionQuestions.filter(question => question.review.status === "editorial-review-required").length,
        legacyUnverified: sectionQuestions.filter(question => question.publicationStatus === "published" && question.review.status === "legacy-unverified").length,
      };
    }),
  };
}

async function fullLengthFormInventory(sections) {
  const [sat, act] = await Promise.all([
    readJson(join(repoRoot, "docs/assessments/blueprints/sat-digital-current.json")),
    readJson(join(repoRoot, "docs/assessments/blueprints/act-enhanced-current.json")),
  ]);
  const publishedBySection = new Map(sections.flatMap(section => section.document.questions ?? [])
    .filter(question => question.publicationStatus === "published")
    .map(question => [`${question.framework.toUpperCase()}/${question.section}`, 0]));
  const approvedBySection = new Map(publishedBySection);
  for (const section of sections) for (const question of section.document.questions ?? []) {
    if (question.publicationStatus !== "published") continue;
    const key = `${question.framework.toUpperCase()}/${question.section}`;
    publishedBySection.set(key, (publishedBySection.get(key) ?? 0) + 1);
    if (question.review.status !== "approved") continue;
    approvedBySection.set(key, (approvedBySection.get(key) ?? 0) + 1);
  }
  const capacity = (inventory, framework, blueprintSections) => Math.min(...blueprintSections.map(section => {
    const bankSection = section.id === "math" ? "sat-math" : section.id === "mathematics" ? "act-math" : section.id;
    return Math.floor((inventory.get(`${framework}/${bankSection}`) ?? 0) / section.questionCount);
  }));
  const actCoreSections = act.sections.filter(section => ["english", "mathematics", "reading"].includes(section.id));
  const satCapacity = capacity(publishedBySection, "SAT", sat.sections);
  const actCoreCapacity = capacity(publishedBySection, "ACT", actCoreSections);
  return {
    availableFullLengthForms: { sat: satCapacity, actCore: actCoreCapacity },
    reviewedFullLengthForms: { sat: capacity(approvedBySection, "SAT", sat.sections), actCore: capacity(approvedBySection, "ACT", actCoreSections) },
    estimatedFreshFormCapacity: {
      sat: satCapacity,
      actCore: actCoreCapacity,
      actWithScience: capacity(publishedBySection, "ACT", act.sections.filter(section => ["english", "mathematics", "reading", "science"].includes(section.id))),
    },
  };
}

async function check(path, validator) {
  const batch = await readJson(resolve(process.cwd(), path));
  const errors = await validateBatch(batch, validator);
  if (errors.length) throw new Error(`Assessment batch is invalid:\n${errors.map(error => `  ${error}`).join("\n")}`);
  return batch;
}

async function writeJson(path, value) {
  await mkdir(resolve(path, ".."), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
}

async function publish(path, validator, { allowUnverified = false, allowAgentReviewed = false } = {}) {
  const batch = await check(path, validator);
  if (batch.questions.some(question => question.publicationStatus !== "draft" || (question.review.status !== "approved" && !(allowAgentReviewed && question.review.status === "independently-checked") && !(allowUnverified && question.review.status === "legacy-unverified")))) {
    throw new Error("Questions must be drafts with approved review; explicitly authorized early publication may use --allow-agent-reviewed for independently checked content or --allow-unverified for legacy-unverified content.");
  }
  if (batch.questions.some(question => {
    if (question.review.status === "legacy-unverified") return false;
    const independentSolve = question.review.history.find(item => item.action === "independent-solve");
    const editorialApproval = question.review.history.find(item => item.action === "editorial-approval");
    if (!independentSolve || !editorialApproval || independentSolve.reviewer === editorialApproval.reviewer) return true;
    if (!["independent-agent", "human-editorial"].includes(independentSolve.reviewerType) || !["ai-editorial", "human-editorial"].includes(editorialApproval.reviewerType)) return true;
    if (question.review.status === "approved") return editorialApproval.reviewerType !== "human-editorial";
    return question.review.status === "independently-checked" && independentSolve.reviewerType !== "independent-agent";
  })) throw new Error("Publication requires a distinct independent solver and editorial reviewer. Approved content requires human-editorial approval; agent-reviewed content must remain independently-checked.");
  if (batch.stimuli.some(stimulus => stimulus.publicationStatus !== "draft")) throw new Error("New stimuli must be draft content before publication.");
  const grouped = new Map();
  for (const question of batch.questions) {
    const key = `${question.framework}/${question.section}`;
    if (!grouped.has(key)) grouped.set(key, { questions: [], stimuli: [] });
    grouped.get(key).questions.push({ ...question, publicationStatus: "published" });
  }
  for (const stimulus of batch.stimuli) for (const key of grouped.keys()) {
    if (key.startsWith(`${stimulus.framework}/`)) grouped.get(key).stimuli.push({ ...stimulus, publicationStatus: "published" });
  }
  const writes = [];
  for (const [key, incoming] of grouped) {
    const destination = join(sourceRoot, "questions", `${key}.json`);
    const current = await readJsonIfExists(destination) ?? { format: "lycium-assessment-section-bank", version: 1, framework: key.split("/")[0], section: key.split("/")[1], questions: [], stimuli: [] };
    const questionKeys = new Set(current.questions.map(question => `${question.id}@${question.revision}`));
    const stimulusKeys = new Set(current.stimuli.map(stimulus => `${stimulus.id}@${stimulus.revision}`));
    if (incoming.questions.some(question => questionKeys.has(`${question.id}@${question.revision}`)) || incoming.stimuli.some(stimulus => stimulusKeys.has(`${stimulus.id}@${stimulus.revision}`))) throw new Error(`${key}: a published revision is immutable; add a new revision instead.`);
    const revisedQuestionIds = new Set(incoming.questions.map(question => question.id));
    current.questions = [
      ...current.questions.map(question => revisedQuestionIds.has(question.id) ? { ...question, publicationStatus: "retired" } : question),
      ...incoming.questions,
    ].sort((a, b) => a.id.localeCompare(b.id) || a.revision - b.revision);
    current.stimuli = [...current.stimuli, ...incoming.stimuli.filter(item => !stimulusKeys.has(`${item.id}@${item.revision}`))].sort((a, b) => a.id.localeCompare(b.id) || a.revision - b.revision);
    writes.push({ source: destination, document: current });
  }
  for (const item of writes) await writeJson(item.source, item.document);
  const sections = await sectionFiles(sourceRoot);
  const manifest = { format: "lycium-assessment-bank-manifest", version: 1, ...inventory(sections), ...await fullLengthFormInventory(sections) };
  await writeJson(join(sourceRoot, "manifests/public-v1.json"), manifest);
  for (const item of sections) {
    const target = join(publicRoot, "questions", relative(join(sourceRoot, "questions"), item.path));
    await writeJson(target, item.document);
  }
  await writeJson(join(publicRoot, "manifest.json"), manifest);
  const unverifiedCount = batch.questions.filter(question => question.review.status === "legacy-unverified").length;
  const independentlyCheckedCount = batch.questions.filter(question => question.review.status === "independently-checked").length;
  console.log(`Published ${batch.questions.length} questions from ${batch.batchId}; ${independentlyCheckedCount} independently checked and ${unverifiedCount} explicitly unverified.`);
}

async function readJsonIfExists(path) {
  try { return await readJson(path); } catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

async function candidateInventoryReport(sections) {
  const files = await candidateFiles();
  const questions = files.flatMap(item => item.batch.questions ?? []);
  const proceduralFamilies = files.flatMap(item => item.batch.families ?? []);
  const proceduralFamilyBatches = files.filter(item => Array.isArray(item.batch.families));
  const retainedRevisions = new Map(sections.flatMap(section => (section.document.questions ?? []).map(question => [`${question.id}@${question.revision}`, question.publicationStatus])));
  const draftCandidates = questions.filter(question => question.publicationStatus === "draft" && !retainedRevisions.has(`${question.id}@${question.revision}`));
  return {
    candidateBatches: files.filter(item => Array.isArray(item.batch.questions)).length,
    candidateQuestions: questions.length,
    candidateDraftQuestions: draftCandidates.length,
    candidateRevisionsInPublishedHistory: questions.filter(question => retainedRevisions.get(`${question.id}@${question.revision}`) === "published").length,
    candidateRevisionsRetiredAfterReplacement: questions.filter(question => retainedRevisions.get(`${question.id}@${question.revision}`) === "retired").length,
    candidateEditorialApprovedQuestions: questions.filter(question => question.review?.status === "approved").length,
    candidateAwaitingEditorialReview: draftCandidates.filter(question => ["generated", "structurally-validated", "independently-checked", "editorial-review-required"].includes(question.review?.status)).length,
    candidateActWritingPrompts: questions.filter(question => question.framework === "ACT" && question.section === "writing").length,
    candidateProceduralFamilyBatches: proceduralFamilyBatches.length,
    candidateProceduralFamilies: proceduralFamilies.length,
    candidateUnreviewedProceduralFamilies: proceduralFamilies.filter(family => family.reviewStatus !== "approved").length,
    candidateApprovedProceduralFamilies: proceduralFamilies.filter(family => family.reviewStatus === "approved").length,
    candidateProceduralInstancesPerFamilyTestRun: proceduralFamilyBatches.reduce((total, item) => total + (item.batch.qaInstancesPerFamily ?? 0), 0),
    candidateProceduralInstancesUnderTest: proceduralFamilyBatches.reduce((total, item) => total + (item.batch.qaInstancesPerFamily ?? 0) * item.batch.families.length, 0),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const allowUnverified = args.includes("--allow-unverified");
  const allowAgentReviewed = args.includes("--allow-agent-reviewed");
  const [command, suppliedPath] = args.filter(argument => !["--", "--allow-unverified", "--allow-agent-reviewed"].includes(argument));
  const path = suppliedPath ?? (command === "check" ? "fixtures/valid-assessment-question-batch.json" : undefined);
  if (!["check", "check-procedural", "report", "publish"].includes(command)) throw new Error("Usage: assessment-bank.mjs <check|check-procedural|report|publish> [batch.json] [--allow-agent-reviewed|--allow-unverified]");
  if (command !== "report" && !path) throw new Error(`${command} requires a candidate batch path.`);
  if (command === "check-procedural") {
    const batch = await readJson(resolve(process.cwd(), path));
    const errors = validateProceduralBatch(batch, await makeProceduralValidator());
    if (errors.length) throw new Error(`Procedural assessment batch is invalid:\n${errors.map(error => `  ${error}`).join("\n")}`);
    console.log(`Valid structure: ${batch.batchId} (${batch.families.length} procedural families; ${batch.qaInstancesPerFamily} QA instances per family).`);
    return;
  }
  const validator = await makeValidator();
  if (command === "check") {
    const batch = await check(path, validator);
    console.log(`Valid structure: ${batch.batchId} (${batch.questions.length} questions, ${batch.stimuli.length} stimuli).`);
  } else if (command === "report") {
    const sections = await sectionFiles(sourceRoot);
    console.log(JSON.stringify({ ...inventory(sections), ...await fullLengthFormInventory(sections), ...await candidateInventoryReport(sections) }, null, 2));
  }
  else await publish(path, validator, { allowUnverified, allowAgentReviewed });
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
