import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotebookMarkdownPreview } from "./NotebookMarkdownPreview";

describe("NotebookMarkdownPreview", () => {
  it("can be prerendered without a browser document", () => {
    expect(typeof document).toBe("undefined");
    expect(renderToString(createElement(NotebookMarkdownPreview, { source: "# Notes" })))
      .toContain("notebook-markdown-preview");
  });
});
