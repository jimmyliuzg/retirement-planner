"""Engine-backed tax evaluator implementing the optimizer's TaxEvaluator protocol."""
from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from ..engine import RetirementPlanner
    from ..optimizer import TaxEvaluation, YearDecision


class EngineTaxEvaluator:
    """Concrete evaluator that uses the engine's tax, ACA, and IRMAA methods.

    This replaces the optimizer's proxy scoring with real calculations.
    Instantiated by the engine and passed to the optimizer via config.
    """

    def __init__(self, engine: "RetirementPlanner"):
        self._engine = engine

    def evaluate(
        self,
        decision: "YearDecision",
        year: int,
        age: int,
        ordinary_income_baseline: float,
        family_size: int = 2,
    ) -> "TaxEvaluation":
        """Compute tax, ACA, and IRMAA costs for a candidate decision."""
        from ..models import TaxableIncome
        from ..optimizer import TaxEvaluation

        decision.compute_totals()

        additional_ordinary = (
            sum(decision.pretax_withdrawals.values())
            + sum(decision.roth_conversions.values())
        )
        total_ordinary = ordinary_income_baseline + additional_ordinary

        ti = TaxableIncome(
            ordinary=total_ordinary,
            capital_gains=decision.realized_ltcg,
            tax_free=sum(decision.roth_withdrawals.values()),
            total=total_ordinary + decision.realized_ltcg,
        )
        baseline_ti = TaxableIncome(
            ordinary=ordinary_income_baseline,
            capital_gains=0.0,
            tax_free=0.0,
            total=ordinary_income_baseline,
        )

        inflation_rate = 0.0
        years_from_base = max(0, year - self._engine.start_year)
        try:
            rates = self._engine.scenario.economic.get_rate("mean")
            inflation_rate = rates.get("general_inflation", 0.0)
        except (AttributeError, KeyError):
            pass

        tax_with = self._engine.calculate_taxes(
            year,
            ti,
            "mean",
            inflation_rate=inflation_rate,
            years_from_base=years_from_base,
        )
        tax_without = self._engine.calculate_taxes(
            year,
            baseline_ti,
            "mean",
            inflation_rate=inflation_rate,
            years_from_base=years_from_base,
        )
        marginal_tax = max(0.0, tax_with - tax_without)

        aca_subsidy = 0.0
        if age < 65:
            aca_subsidy = self._engine.calculate_aca_subsidy(
                total_ordinary, family_size, self._engine.scenario.state
            )

        irmaa_cost = 0.0
        if age >= 65:
            irmaa_cost = self._engine.calculate_irmaa(total_ordinary, age)

        niit = 0.0
        if decision.realized_ltcg > 0:
            magi = total_ordinary + decision.realized_ltcg
            niit = self._engine.calculate_niit(decision.realized_ltcg, magi)

        total_cost = marginal_tax + irmaa_cost - aca_subsidy

        return TaxEvaluation(
            total_tax=marginal_tax,
            aca_subsidy=aca_subsidy,
            irmaa_cost=irmaa_cost,
            niit=niit,
            total_cost=total_cost,
        )
