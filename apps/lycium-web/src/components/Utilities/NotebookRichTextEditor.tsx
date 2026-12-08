"use client";

import { useEffect, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import { TableKit } from "@tiptap/extension-table";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Bold, CheckSquare, Heading1, Heading2, Italic, List, ListOrdered, Plus, Quote, Table2, Sigma } from "lucide-react";
import { NotebookInlineMath } from "./NotebookInlineMath";

type Props = { value: string; onChange: (value: string) => void; onSelectionChange: (value: string) => void; onUseSelection: (value: string) => void };

export default function NotebookRichTextEditor({ value, onChange, onSelectionChange, onUseSelection }: Props) {
  const editor = useEditor({
    extensions: [StarterKit.configure({ heading: { levels: [1, 2, 3] } }), TableKit, TaskList, TaskItem.configure({ nested: true }), NotebookInlineMath, Markdown],
    content: value,
    contentType: "markdown",
    immediatelyRender: false,
    editorProps: { attributes: { "aria-label": "Note contents", class: "lycium-notebook-prose" } },
    onUpdate: ({ editor: current }) => onChange(current.getMarkdown()),
    onSelectionUpdate: ({ editor: current }) => {
      const { from, to } = current.state.selection;
      const selected = from === to ? "" : current.state.doc.textBetween(from, to, "\n").trim().slice(0, 4000);
      onSelectionChange(selected);
    },
  });

  useEffect(() => {
    if (editor && editor.getMarkdown() !== value) editor.commands.setContent(value, { contentType: "markdown" });
  }, [editor, value]);

  if (!editor) return <div className="lycium-notebook-prose lycium-notebook-prose-loading" aria-busy="true">Opening editor…</div>;
  const command = (label: string, icon: ReactNode, action: () => void, pressed?: boolean) =>
    <button key={label} type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={action}>{icon}</button>;

  return <div className="lycium-notebook-rich-editor">
    <div className="lycium-notebook-editor-toolbar" role="toolbar" aria-label="Note formatting">
      {command("Heading 1", <Heading1 size={17}/>, () => editor.chain().focus().toggleHeading({ level: 1 }).run(), editor.isActive("heading", { level: 1 }))}
      {command("Heading 2", <Heading2 size={17}/>, () => editor.chain().focus().toggleHeading({ level: 2 }).run(), editor.isActive("heading", { level: 2 }))}
      {command("Bold", <Bold size={16}/>, () => editor.chain().focus().toggleBold().run(), editor.isActive("bold"))}
      {command("Italic", <Italic size={16}/>, () => editor.chain().focus().toggleItalic().run(), editor.isActive("italic"))}
      <span aria-hidden="true"/>
      {command("Bulleted list", <List size={17}/>, () => editor.chain().focus().toggleBulletList().run(), editor.isActive("bulletList"))}
      {command("Numbered list", <ListOrdered size={17}/>, () => editor.chain().focus().toggleOrderedList().run(), editor.isActive("orderedList"))}
      {command("Checklist", <CheckSquare size={16}/>, () => editor.chain().focus().toggleTaskList().run(), editor.isActive("taskList"))}
      {command("Quote", <Quote size={16}/>, () => editor.chain().focus().toggleBlockquote().run(), editor.isActive("blockquote"))}
      {command("Insert table", <Table2 size={16}/>, () => editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run())}
      {command("Insert inline equation", <Sigma size={17}/>, () => editor.chain().focus().insertContent({ type: "notebookInlineMath", attrs: { latex: "x = y" } }).run())}
      <button type="button" className="lycium-notebook-selection-action" disabled={editor.state.selection.empty}
        onClick={() => onUseSelection(editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, "\n").trim().slice(0, 4000))}>
        <Plus size={15}/> Use selection as flashcard prompt
      </button>
    </div>
    <EditorContent editor={editor}/>
  </div>;
}
