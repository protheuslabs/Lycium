"use client";

import React, { useState } from "react";

interface Row {
  id: number;
  name: string;
  major: string;
  gpa: number;
}

const SAMPLE_ROWS: Row[] = [
  { id: 1, name: "Alice", major: "Computer Science", gpa: 3.9 },
  { id: 2, name: "Bob", major: "Physics", gpa: 3.7 },
  { id: 3, name: "Charlie", major: "Mathematics", gpa: 3.85 },
];

export function DatabaseStudioUtility() {
  const [query, setQuery] = useState("SELECT id, name, major, gpa FROM students WHERE gpa >= 3.8;");
  const [results, setResults] = useState<Row[]>(SAMPLE_ROWS.filter((r) => r.gpa >= 3.8));
  const [error, setError] = useState<string | null>(null);

  const runQuery = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const q = query.trim().toLowerCase();
    if (!q.startsWith("select")) {
      setError("Local preview supports SELECT queries on the 'students' table.");
      return;
    }
    const whereMatch = q.match(/where\s+gpa\s*>=\s*([\d.]+)/);
    if (whereMatch) {
      const min = parseFloat(whereMatch[1]);
      setResults(SAMPLE_ROWS.filter((r) => r.gpa >= min));
    } else {
      setResults(SAMPLE_ROWS);
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-4">
      <aside className="rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mb-2 font-semibold uppercase tracking-wide text-neutral-500">Schema</div>
        <div className="font-mono font-semibold text-blue-600 dark:text-blue-400">students</div>
        <ul className="mt-1 space-y-1 pl-2 font-mono text-neutral-500">
          <li>id (INTEGER)</li>
          <li>name (TEXT)</li>
          <li>major (TEXT)</li>
          <li>gpa (REAL)</li>
        </ul>
      </aside>

      <div className="space-y-3 md:col-span-3">
        <form onSubmit={runQuery} className="space-y-2">
          <textarea
            rows={4}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 bg-neutral-950 p-3 font-mono text-xs text-neutral-100 dark:border-neutral-800"
          />
          <button type="submit" className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-medium text-white hover:bg-blue-700">
            Run Query
          </button>
        </form>

        {error && <p className="text-xs text-rose-500">{error}</p>}

        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950">
              <tr>
                <th className="p-2">id</th>
                <th className="p-2">name</th>
                <th className="p-2">major</th>
                <th className="p-2">gpa</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} className="border-b border-neutral-100 dark:border-neutral-800/60">
                  <td className="p-2 font-mono">{r.id}</td>
                  <td className="p-2">{r.name}</td>
                  <td className="p-2">{r.major}</td>
                  <td className="p-2 font-mono">{r.gpa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
