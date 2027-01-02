"use client";

import { useEffect, useState } from "react";
import { calculatePricing, calculateAcquisition, projectPricingCohort } from "./pricingSimulatorModel";
import "./studentUtilities.css";

export function PricingSimulatorUtility() {
  const [price, setPrice] = useState("19");
  const [cost, setCost] = useState("3");
  const [customers, setCustomers] = useState("250");
  const [churn, setChurn] = useState("4");
  const [acquisition, setAcquisition] = useState("");
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const data = JSON.parse(localStorage.getItem("lycium-pricing-assumptions-v1") || "null");
      if (Array.isArray(data) && data.length === 5 && data.every(value => typeof value === "string")) {
        setPrice(data[0]); setCost(data[1]); setCustomers(data[2]); setChurn(data[3]); setAcquisition(data[4]);
      }
    } catch { /* optional storage */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) try { localStorage.setItem("lycium-pricing-assumptions-v1", JSON.stringify([price, cost, customers, churn, acquisition])); } catch { /* optional storage */ }
  }, [ready, price, cost, customers, churn, acquisition]);
  const fields = [
    { label: "Monthly price ($)", value: price, set: setPrice, max: undefined },
    { label: "Monthly cost per customer ($)", value: cost, set: setCost, max: undefined },
    { label: "Active customers", value: customers, set: setCustomers, max: undefined },
    { label: "Monthly churn (%)", value: churn, set: setChurn, max: 100 },
  ];
  const result = calculatePricing(price, cost, customers, churn);
  const cohort = projectPricingCohort(price, cost, customers, churn);
  const acquisitionMetrics = result ? calculateAcquisition(price, cost, churn, acquisition) : null;
  const currency = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  return <div className="grid gap-4">
    <div className="grid gap-3 sm:grid-cols-2">
      {fields.map(({ label, value, set, max }) => <label key={label} className="utility-chem-field"><span>{label}</span>
        <input type="number" min={0} max={max} step={label === "Active customers" ? 1 : "any"} disabled={!ready} value={value} onChange={event => set(event.target.value)}/>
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
    <label className="utility-chem-field"><span>Customer acquisition cost ($, optional)</span><input type="number" min={0} step="any" disabled={!ready} value={acquisition} onChange={event => setAcquisition(event.target.value)}/></label>
    {acquisition.trim() && (!acquisitionMetrics ? <p role="alert">Enter a finite, nonnegative acquisition cost and valid pricing assumptions.</p> :
      <div className="grid gap-3 sm:grid-cols-2" aria-live="polite">
        <div className="grid gap-1 rounded-xl border p-3"><small>Gross profit payback</small><strong>{acquisitionMetrics.payback === null ? "No positive gross profit" : `${acquisitionMetrics.payback.toFixed(2)} months`}</strong></div>
        <div className="grid gap-1 rounded-xl border p-3"><small>Lifetime gross profit / CAC</small><strong>{acquisitionMetrics.ratio === null ? "Unavailable at zero churn or CAC" : `${acquisitionMetrics.ratio.toFixed(2)}×`}</strong></div>
      </div>)}
    {result && <details className="rounded-xl border p-3"><summary>12-month existing customer forecast</summary>
      {cohort ? <><p className="my-2">Cumulative revenue: <strong>{currency(cohort.totalRevenue)}</strong> · Gross profit: <strong>{currency(cohort.totalProfit)}</strong></p>
      <div className="overflow-x-auto"><table className="w-full text-sm" aria-label="Existing customer forecast"><thead><tr><th scope="col">Month</th><th scope="col">Expected customers</th><th scope="col">Revenue</th><th scope="col">Gross profit</th></tr></thead>
      <tbody>{cohort.rows.map(row => <tr key={row.month} className="border-t"><th scope="row">{row.month}</th><td>{row.customers.toFixed(1)}</td><td>{currency(row.revenue)}</td><td>{currency(row.profit)}</td></tr>)}</tbody></table></div>
      <p className="text-xs">Month 1 starts with today's customers; churn is applied at each month end.</p></> : <p>Forecast exceeds the supported numeric range.</p>}
    </details>}
    <button type="button" disabled={!ready} className="rounded-lg border p-2" onClick={() => { setPrice("19"); setCost("3"); setCustomers("250"); setChurn("4"); setAcquisition(""); }}>Reset example assumptions</button>
    <small>Assumes constant monthly churn and price, with no new customers. Lifetime gross profit uses monthly gross profit per customer divided by churn.</small>
  </div>;
}
