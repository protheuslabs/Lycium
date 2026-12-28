import { expect, it } from "vitest";
import { buildTableSql } from "./DatabaseDesignerUtility";
import { visibleFormFields, validateFormValues, type FormField } from "./formBuilderModel";
import { addMapNode, EMPTY_CONCEPT_MAP, normalizeConceptMap, updateMapNode } from "./conceptMapModel";

it("generates quoted PostgreSQL identifiers and one composite primary key", () => {
  const columns = [{ id: "a", name: 'order" key', type: "TEXT", pk: true, nullable: false }, { id: "b", name: "select", type: "INTEGER", pk: true, nullable: false }];
  expect(buildTableSql("order", columns)).toBe('CREATE TABLE "order" (\n  "order"" key" TEXT NOT NULL,\n  "select" INTEGER NOT NULL,\n  PRIMARY KEY ("order"" key", "select")\n);');
  expect(buildTableSql("order", [columns[0], columns[0]])).toBe("");
  expect(buildTableSql("", columns)).toBe("");
});
it("checks unchecked checkbox conditions and ignores inapplicable checkbox lengths", () => {
  const fields: FormField[] = [{ id:"a", label:"A", type:"checkbox", required:false, min:"10" }, { id:"b",label:"B",type:"text",required:true,condition:{fieldId:"a",equals:"false"}}];
  expect(visibleFormFields(fields,{}).map(f=>f.id)).toEqual(["a","b"]);
  expect(validateFormValues(fields,{a:"true"})).toEqual({});
});
it("preserves nested concept branches and blank intermediate labels on edit/reload", () => {
  let map=addMapNode(EMPTY_CONCEPT_MAP,{id:"first",text:"First",parentId:"root",relation:""});
  map=addMapNode(map,{id:"second",text:"Second",parentId:"first",relation:""});
  map=updateMapNode(map,"first",{text:""});
  expect(map.nodes).toHaveLength(3);
  expect(normalizeConceptMap(JSON.parse(JSON.stringify(map))).nodes.find(n=>n.id==="second")?.parentId).toBe("first");
});
