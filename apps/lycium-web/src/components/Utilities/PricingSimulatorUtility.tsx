"use client";

import { UtilityCopyButton } from "./UtilityCopyButton";

import { useState } from "react";
import { calculatePricing } from "./pricingSimulatorModel";
import "./studentUtilities.css";

export function PricingSimulatorUtility() {
  const [price, setPrice] = useState("19");
  const [cost, setCost] = useState("3");
  const [customers, setCustomers] = useState("250");
  const [churn, setChurn] = useState("4");
  const fields = [
    { label: "Monthly price ($)", value: price, set: setPrice, max: undefined },
    { label: "Monthly cost per customer ($)", value: cost, set: setCost, max: undefined },
    { label: "Active customers", value: customers, set: setCustomers, max: undefined },
    { label: "Monthly churn (%)", value: churn, set: setChurn, max: 100 },
  ];
  const result = calculatePricing(price, cost, customers, churn);
  const currency = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  return <div className="grid gap-4">
      <div className="utility-row-actions"><UtilityCopyButton label="Copy pricing projection" text={result ? `Monthly revenue: ${result.mrr.toFixed(2)}\nMonthly profit: ${result.profit.toFixed(2)}\nMargin: ${result.margin === null ? "N/A" : result.margin.toFixed(2) + "%"}\nLTV: ${result.ltv === null ? "N/A" : result.ltv.toFixed(2)}` : ""}/></div>
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(({ label, value, set, max }) => <label key={label} className="utility-chem-field"><span>{label}</span>
        <input type="number" min={0} max={max} step={label === "Active customers" ? 1 : "any"} value={value} onChange={event => set(event.target.value)}/>
      </label>)}
    </div>
    {!result ? <p role="alert">Enter finite nonnegative values, a whole customer count and churn from 0 to 100%.</p> :
      <div className="grid gap-3 sm:grid-cols-2" aria-live="polite">
        {[
          ["Monthly recurring revenue", currency(result.mrr)],
          ["Monthly gross profit", currency(result.profit)],
          ["Gross margin", result.margin === null ? "Unavailable" : `${result.margin.toFixed(1)}%`],
          ["Gross profit per customer lifetime", result.ltv === null ? "Unavailable at zero churn" : currency(result.ltv)],
          ["Customers retained next month", result.retained.toFixed(1)],
          ["Next month revenue after churn", currency(result.nextRevenue)],
        ].map(([label, value]) => <div key={label} className="grid gap-1 rounded-xl border p-3"><small>{label}</small><strong className="text-lg">{value}</strong></div>)}
      </div>}
    <small>Assumes constant monthly churn and price, with no new customers. Lifetime gross profit uses monthly gross profit per customer divided by churn.</small>
  </div>;
}
