"use client";

import React, { useState } from "react";

export function PricingSimulatorUtility() {
  const [price, setPrice] = useState(19);
  const [costPerUser, setCostPerUser] = useState(3);
  const [customers, setCustomers] = useState(250);
  const [monthlyChurnPct, setMonthlyChurnPct] = useState(4);

  const mrr = price * customers;
  const totalCost = costPerUser * customers;
  const grossProfit = mrr - totalCost;
  const marginPct = mrr > 0 ? Math.round((grossProfit / mrr) * 100) : 0;
  const ltv = monthlyChurnPct > 0 ? Math.round(price / (monthlyChurnPct / 100)) : price * 24;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-slate-500">Monthly Price ($)</span>
          <input type="number" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800" />
        </label>
        <label className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-slate-500">Cost / User ($)</span>
          <input type="number" min={0} value={costPerUser} onChange={(e) => setCostPerUser(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800" />
        </label>
        <label className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-slate-500">Active Customers</span>
          <input type="number" min={0} value={customers} onChange={(e) => setCustomers(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800" />
        </label>
        <label className="rounded-xl border border-slate-200 bg-white p-4 text-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="block text-slate-500">Monthly Churn (%)</span>
          <input type="number" min={0} max={100} step={0.5} value={monthlyChurnPct} onChange={(e) => setMonthlyChurnPct(Number(e.target.value) || 0)} className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2 py-1.5 text-sm font-semibold dark:border-slate-700 dark:bg-slate-800" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Projected MRR</div>
          <div className="mt-1 text-2xl font-bold">${mrr.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Gross Profit / mo</div>
          <div className="mt-1 text-2xl font-bold">${grossProfit.toLocaleString()}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Gross Margin</div>
          <div className="mt-1 text-2xl font-bold">{marginPct}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs text-slate-500">Estimated LTV</div>
          <div className="mt-1 text-2xl font-bold">${ltv.toLocaleString()}</div>
        </div>
      </div>
    </div>
  );
}
