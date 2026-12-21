"use client";

import { useState } from "react";
import { calculatePricing } from "./pricingSimulatorModel";
import "./studentUtilities.css";

export function PricingSimulatorUtility() {
  const [price, setPrice] = useState("19");
  const [cost, setCost] = useState("3");
  const [customers, setCustomers] = useState("250");
  const [churn, setChurn] = useState("4");
  const [newCustomers, setNewCustomers] = useState("0");
  const fields = [
    { label: "Monthly price ($)", value: price, set: setPrice, max: undefined },
    { label: "Monthly cost per customer ($)", value: cost, set: setCost, max: undefined },
    { label: "Active customers", value: customers, set: setCustomers, max: undefined },
    { label: "Monthly churn (%)", value: churn, set: setChurn, max: 100 },
    { label: "New customers next month", value: newCustomers, set: setNewCustomers, max: undefined },
  ];
  const result = calculatePricing(price, cost, customers, churn, newCustomers);
  const currency = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  return <div className="pricing-simulator-workspace">
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(({ label, value, set, max }) => <label key={label} className="utility-chem-field"><span>{label}</span>
        <input type="number" min={0} max={max} step={label === "Active customers" || label === "New customers next month" ? 1 : "any"} value={value} onChange={event => set(event.target.value)}/>
      </label>)}
    </div>
    {!result ? <p role="alert">Enter finite nonnegative values, a whole customer count and churn from 0 to 100%.</p> :
      <div className="pricing-simulator-results" aria-live="polite">
        <div className="pricing-simulator-primary"><article><small>Monthly recurring revenue</small><strong>{currency(result.mrr)}</strong></article><article><small>Monthly gross profit</small><strong>{currency(result.profit)}</strong></article><article><small>Gross margin</small><strong>{result.margin === null ? "Unavailable" : `${result.margin.toFixed(1)}%`}</strong></article></div>
        <div className="pricing-simulator-secondary"><span>{result.retained.toFixed(1)} customers retained after churn</span><span>+ {result.newCustomers} new customers</span><span>{result.nextCustomers.toFixed(1)} projected customers</span><span>{currency(result.nextRevenue)} projected next-month revenue</span><span>{result.ltv === null ? "Lifetime gross profit unavailable at zero churn" : `${currency(result.ltv)} lifetime gross profit per customer`}</span></div>
      </div>}
    <small>Assumes constant monthly churn and price. Next-month revenue includes {result?.newCustomers ?? 0} new customers. Lifetime gross profit uses monthly gross profit per customer divided by churn.</small>
  </div>;
}
