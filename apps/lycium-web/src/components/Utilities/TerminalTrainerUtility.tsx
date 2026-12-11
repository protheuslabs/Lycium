"use client";

import React, { useState } from "react";

const FILES: Record<string, string> = {
  "notes.txt": "Lycium Terminal Trainer\nPractice commands: ls, pwd, cat notes.txt, echo hello, clear, help",
  "todo.md": "- Review linear algebra\n- Finish lab report",
};

export function TerminalTrainerUtility() {
  const [history, setHistory] = useState<string[]>([
    "Lycium Shell Sandbox — type 'help' for available commands.",
  ]);
  const [cmd, setCmd] = useState("");

  const runCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cmd.trim();
    if (!raw) return;
    const [bin, ...args] = raw.split(/\s+/);
    let out = "";

    if (bin === "clear") {
      setHistory([]);
      setCmd("");
      return;
    } else if (bin === "help") {
      out = "Commands: ls, pwd, cat <file>, echo <text>, date, clear, help";
    } else if (bin === "pwd") {
      out = "/home/student/workspace";
    } else if (bin === "ls") {
      out = Object.keys(FILES).join("  ");
    } else if (bin === "cat") {
      const target = args[0];
      out = target && FILES[target] ? FILES[target] : `cat: ${target || ""}: No such file`;
    } else if (bin === "echo") {
      out = args.join(" ");
    } else if (bin === "date") {
      out = new Date().toString();
    } else {
      out = `${bin}: command not found (try 'help')`;
    }

    setHistory((prev) => [...prev, `$ ${raw}`, out]);
    setCmd("");
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-neutral-950 p-4 font-mono text-xs text-neutral-100">
      <div className="max-h-72 space-y-1 overflow-auto">
        {history.map((line, i) => (
          <div key={i} className="whitespace-pre-wrap">{line}</div>
        ))}
      </div>
      <form onSubmit={runCommand} className="flex items-center gap-2 border-t border-neutral-800 pt-2">
        <span className="text-emerald-400">$</span>
        <input
          type="text"
          value={cmd}
          onChange={(e) => setCmd(e.target.value)}
          placeholder="Type a command..."
          className="flex-1 bg-transparent text-neutral-100 outline-none"
          autoFocus
        />
      </form>
    </div>
  );
}
