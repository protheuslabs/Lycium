import { Check, Scale, WandSparkles } from "lucide-react";
import { balanceReaction, reactionConservation, type ReactionDocument } from "./reactionModel";
import ReactionEquation, { DisplayEquation } from "./ReactionEquation";

type Props = { document: ReactionDocument; readonly: boolean; allowAutomaticBalance: boolean; showBalanceIndicator: boolean; showCounts: boolean; allowFormulaEditing: boolean; allowCoefficientEditing: boolean; onChange: (next: ReactionDocument) => void; onStatus: (message: string) => void };

export default function EquationBuilder({ document, readonly, allowAutomaticBalance, showBalanceIndicator, showCounts, allowFormulaEditing, allowCoefficientEditing, onChange, onStatus }: Props) {
  let conservation: ReturnType<typeof reactionConservation> | null = null;
  try { conservation = reactionConservation(document); } catch { conservation = null; }
  const balance = () => {
    const result = balanceReaction(document);
    if (result.status !== "balanced") { onStatus(result.message); return; }
    const all = [...document.reactants, ...document.products].map((entry, index) => ({ ...entry, coefficient: result.coefficients[index] }));
    onChange({ ...document, reactants: all.slice(0, document.reactants.length), products: all.slice(document.reactants.length), quantityInputs: [] });
    onStatus("Equation balanced with the smallest whole-number ratio.");
  };
  return <div className="reaction-builder-view">
    <section className="reaction-primary-panel"><div className="reaction-section-heading"><div><span>Equation builder</span><h2>Construct and balance the reaction</h2></div>{showBalanceIndicator && conservation?.balanced && <span className="reaction-balanced-badge"><Check size={15}/> Balanced</span>}</div>
      <DisplayEquation document={document}/><ReactionEquation document={document} readonly={readonly} allowFormulaEditing={allowFormulaEditing} allowCoefficientEditing={allowCoefficientEditing} onChange={onChange}/>
      {allowAutomaticBalance && !readonly && <button className="reaction-primary-action" onClick={balance}><WandSparkles size={17}/> Balance equation</button>}
    </section>
    {showCounts && <aside className="reaction-conservation"><div className="reaction-section-heading compact"><div><span>Conservation</span><h3><Scale size={17}/> Atom counts</h3></div></div>{conservation ? <><div className="reaction-count-header"><span>Element</span><span>Reactants</span><span>Products</span></div>{conservation.rows.map(row => <div className="reaction-count-row" data-balanced={row.difference === 0} key={row.symbol}><b>{row.symbol}</b><span>{row.reactants}</span><span>{row.products}</span></div>)}<div className="reaction-charge-row"><span>Net charge</span><b>{conservation.reactantCharge}</b><b>{conservation.productCharge}</b></div><p className={conservation.balanced ? "reaction-good" : "reaction-warning"}>{conservation.balanced ? "Atoms and charge are conserved." : "Adjust coefficients until every row matches."}</p></> : <p className="reaction-warning">Enter valid formulas to compare atom counts.</p>}</aside>}
  </div>;
}
