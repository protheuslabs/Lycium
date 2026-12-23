import { expect, test } from "vitest";
import { retainPreviewDocument, updateAutoRunProject, type SandboxProject } from "./codePlaygroundHelpers";
const original: SandboxProject = { id: "local", name: "Project", packages: [], files: [
  {id:"home",name:"index.html",lang:"html",content:"<h1>Home</h1>"},
  {id:"about",name:"pages/about.html",lang:"html",content:"<h1>About</h1>"},
] };
test("pending auto-run retains the latest selected document without repeating an identical run", () => {
  const current = {...original, previewDocument:"pages/about.html"};
  expect(updateAutoRunProject(current, original)).toBe(current);
  const edited = {...original, files:original.files.map(file => file.id === "about" ? {...file,content:"<h1>Edited</h1>"} : file)};
  expect(updateAutoRunProject(current, edited)).toEqual({...edited,previewDocument:"pages/about.html"});
});
test("renames retain the selected file ID; deletion or switching projects falls back", () => {
  const current = {...original, previewDocument:"pages/about.html"};
  const renamed = {...original, files:original.files.map(file => file.id === "about" ? {...file,name:"renamed/about.html"} : file)};
  expect(retainPreviewDocument(current,renamed).previewDocument).toBe("renamed/about.html");
  expect(retainPreviewDocument(current,{...original,files:[original.files[0]!]}).previewDocument).toBeUndefined();
  expect(retainPreviewDocument(current,{...original,id:"other"}).previewDocument).toBeUndefined();
});
