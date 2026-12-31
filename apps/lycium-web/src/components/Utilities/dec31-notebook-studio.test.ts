import { describe, expect, it } from "vitest";
import { createNotebook } from "./notebookModel";
import { notebookExportName } from "./notebookStudioHelpers";
import { buildNotebookDisplayState } from "./notebookStudioDisplayState";

describe("Notebook Studio document identity", () => {
  it("keeps Unicode notebook names in portable export filenames", () => {
    expect(notebookExportName(" Café / 測定 ")).toBe("café-測定.ipynb");
    expect(notebookExportName("///")).toBe("notebook.ipynb");
    expect(Array.from(notebookExportName("日".repeat(100))).length).toBe(86);
  });
  it("shows the active document's actual title rather than its stale saved summary", () => {
    const notebook = createNotebook("New title");
    const state = buildNotebookDisplayState({notebook,kernelStatus:"idle",filter:"",summaries:[{id:notebook.id,title:"Old title",folder:"Notebooks",updatedAt:""}],activeTabIds:[notebook.id],sidebarWidth:240,files:[],filesNotebookId:notebook.id});
    expect(state.tabs[0]?.title).toBe("New title");
  });
});
