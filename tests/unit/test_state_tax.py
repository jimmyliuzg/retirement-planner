"""Unit and integration tests for multi-state income tax calculations."""
from datetime import date

import pytest

from retirement_planner.engine import RetirementPlanner
from retirement_planner.models import (
    EconomicAssumptions,
    Person,
    Scenario,
    TaxableIncome,
)
from retirement_planner.state_tax import (
    calculate_other_state_tax,
    state_tax_tier,
    state_tax_warning,
)
from retirement_planner.tax_law import FilingStatus


def _planner_for_state(state: str) -> RetirementPlanner:
    scenario = Scenario(
        name=f"State tax test ({state})",
        description="",
        start_year=2026,
        primary=Person("A", date(1980, 1, 1), date(2045, 1, 1), 90),
        spouse=Person("B", date(1982, 1, 1), date(2045, 1, 1), 90),
        economic=EconomicAssumptions(general_inflation=0.025),
        accounts=[],
        income_streams=[],
        expenses=[],
        mortgages=[],
        state=state,
    )
    return RetirementPlanner(scenario)


def test_state_tax_tiers_and_warnings():
    assert state_tax_tier("CA") == "full"
    assert state_tax_warning("CA") is None

    assert state_tax_tier("TX") == "no_income_tax"
    assert state_tax_warning("TX") is None

    assert state_tax_tier("WA") == "no_income_tax"
    assert "7%" in (state_tax_warning("WA") or "")

    assert state_tax_tier("NY") == "simplified"
    assert "simplified" in (state_tax_warning("NY") or "").lower()

    assert state_tax_tier("VT") == "unmodeled"
    assert "not modeled for VT" in (state_tax_warning("VT") or "")


def test_zero_income_tax_states_and_washington_ltcg():
    assert calculate_other_state_tax("TX", 250_000, 100_000, FilingStatus.MFJ, 2025) == 0.0
    assert calculate_other_state_tax("FL", 250_000, 100_000, FilingStatus.SINGLE, 2025) == 0.0

    # WA: 0% on ordinary income and capital gains below the $270k exemption
    assert calculate_other_state_tax("WA", 400_000, 200_000, FilingStatus.MFJ, 2025) == 0.0
    # WA: 7% on capital gains above $270k in 2025
    wa_tax = calculate_other_state_tax("WA", 100_000, 370_000, FilingStatus.MFJ, 2025)
    assert wa_tax == pytest.approx(7_000.0)


def test_flat_and_surtax_states():
    # Colorado: 4.4% above $30k MFJ standard deduction in 2025
    co_tax = calculate_other_state_tax("CO", 130_000, 0, FilingStatus.MFJ, 2025)
    assert co_tax == pytest.approx(100_000 * 0.044)

    # Massachusetts: 5% flat + 4% surtax above $1,083,150
    ma_low = calculate_other_state_tax("MA", 200_000, 0, FilingStatus.MFJ, 2025)
    ma_high = calculate_other_state_tax("MA", 1_500_000, 0, FilingStatus.MFJ, 2025)
    assert ma_low == pytest.approx((200_000 - 8_800) * 0.05)
    expected_high = (1_500_000 - 8_800) * 0.05 + (1_500_000 - 8_800 - 1_083_150) * 0.04
    assert ma_high == pytest.approx(expected_high)


def test_progressive_state_brackets_and_filing_status():
    ny_single = calculate_other_state_tax("NY", 200_000, 0, FilingStatus.SINGLE, 2025)
    ny_mfj = calculate_other_state_tax("NY", 200_000, 0, FilingStatus.MFJ, 2025)
    assert ny_single > ny_mfj > 0

    # Inflation indexing reduces real-bracket creep in future years for same nominal income
    ny_2025 = calculate_other_state_tax("NY", 200_000, 0, FilingStatus.MFJ, 2025, 0.03)
    ny_2035 = calculate_other_state_tax("NY", 200_000, 0, FilingStatus.MFJ, 2035, 0.03)
    assert ny_2035 < ny_2025


def test_engine_calculate_taxes_orders_states_realistically():
    ti = TaxableIncome(ordinary=250_000, capital_gains=50_000, total=300_000)
    tax_tx = _planner_for_state("TX").calculate_taxes(2026, ti, filing_status=FilingStatus.MFJ)
    tax_co = _planner_for_state("CO").calculate_taxes(2026, ti, filing_status=FilingStatus.MFJ)
    tax_ny = _planner_for_state("NY").calculate_taxes(2026, ti, filing_status=FilingStatus.MFJ)
    tax_ca = _planner_for_state("CA").calculate_taxes(2026, ti, filing_status=FilingStatus.MFJ)
    assert tax_tx < tax_co < tax_ny < tax_ca
