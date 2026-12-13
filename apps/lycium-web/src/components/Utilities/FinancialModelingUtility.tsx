"use client";

import React, { useState } from "react";

export function FinancialModelingUtility() {
  const [startingCash, setStartingCash] = useState(50000);
  const [monthlyRev, setMonthlyRev] = useState(8000);
  const [growthPct, setGrowthPct] = useState(10);
  const [monthlyOpex, setMonthlyOpex] = useState(11000);

  const months = Array.from({ length: 12 }, (_, idx) => {
    const rev = Math.round(monthlyRev * Math.pow(1 + growthPct / 100, idx));
    const net = rev - monthlyOpex;
    return { month: `M${idx + 1}`, rev, opex: monthlyOpex, net };
  });

  let cash = startingCash;
  const rows = months.map((m) => {
    cash += m.net;
    return { ...m, endingCash: cash };
  });

  const endingCash = rows[rows.length - 1].endingCash;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <span className="block text-neutral-500">Starting Cash ($)</span>
          <input type="number" value={startingCash} onChange={(e) => setStartingCash(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 text-sm font-semibold dark:border-neutral-700 dark:bg-neutral-800" />
        </label>
        <label className="rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <span className="block text-neutral-500">Month 1 Revenue ($)</span>
          <input type="number" value={monthlyRev} onChange={(e) => setMonthlyRev(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 text-sm font-semibold dark:border-neutral-700 dark:bg-neutral-800" />
        </label>
        <label className="rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <span className="block text-neutral-500">Monthly Growth (%)</span>
          <input type="number" value={growthPct} onChange={(e) => setGrowthPct(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 text-sm font-semibold dark:border-neutral-700 dark:bg-neutral-800" />
        </label>
        <label className="rounded-xl border border-neutral-200 bg-white p-3 text-xs dark:border-neutral-800 dark:bg-neutral-900">
          <span className="block text-neutral-500">Monthly OpEx ($)</span>
          <input type="number" value={monthlyOpex} onChange={(e) => setMonthlyOpex(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-neutral-300 bg-neutral-50 px-2 py-1 text-sm font-semibold dark:border-neutral-700 dark:bg-neutral-800" />
        </label>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-4 text-sm dark:border-neutral-800 dark:bg-neutral-900">
        12-Month Ending Cash: <strong className={endingCash >= 0 ? "text-emerald-600" : "text-rose-500"}>${endingCash.toLocaleString()}</strong>
      </div>

      <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950">
            <tr>
              <th className="p-2.5">Month</th>
              <th className="p-2.5">Revenue</th>
              <th className="p-2.5">OpEx</th>
              <th className="p-2.5">Net</th>
              <th className="p-2.5">Ending Cash</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.month} className="border-b border-neutral-100 dark:border-neutral-800/60">
                <td className="p-2.5 font-medium">{r.month}</td>
                <td className="p-2.5">${r.rev.toLocaleString()}</td>
                <td className="p-2.5">${r.opex.toLocaleString()}</td>
                <td className={`p-2.5 font-medium ${r.net >= 0 ? "text-emerald-600" : "text-rose-500"}`}>${r.net.toLocaleString()}</td>
                <td className="p-2.5 font-semibold">${r.endingCash.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
