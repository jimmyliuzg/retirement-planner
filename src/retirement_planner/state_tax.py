"""Data-driven multi-state income tax schedules and coverage metadata.

California retains its dedicated full model in ``tax_law.py`` (including
itemized deduction phaseouts and the 1% Mental Health Services Tax).
This module extends coverage to:
  - All 9 zero-broad-income-tax states (with Washington's 7% LTCG excise tax)
  - 25 high-population flat-rate and progressive states + DC using 2025/2026
    published schedules (brackets and standard deductions indexed forward)
  - Explicit disclosure metadata for simplified vs. unmodeled states
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Literal, Optional, Sequence, Tuple

from .tax_law import Bracket, FilingStatus, bracket_tax

StateTaxTier = Literal["full", "no_income_tax", "simplified", "unmodeled"]

NO_INCOME_TAX_STATES = frozenset({"AK", "FL", "NH", "NV", "SD", "TN", "TX", "WA", "WY"})

# Base year for the simplified state schedules below.
STATE_TAX_BASE_YEAR = 2025

# Washington 7% long-term capital gains excise tax exemption (2025 indexed).
WA_LTCG_EXEMPTION_2025 = 270_000.0
WA_LTCG_RATE = 0.07


@dataclass(frozen=True)
class StateSchedule:
    """Simplified state income-tax schedule (nominal 2025 base year)."""

    name: str
    std_deduction_single: float
    std_deduction_mfj: float
    brackets_single: Tuple[Tuple[float, float], ...]
    brackets_mfj: Optional[Tuple[Tuple[float, float], ...]] = None
    surtax_threshold: Optional[float] = None
    surtax_rate: float = 0.0
    notes: str = ""


def _flat(rate: float) -> Tuple[Tuple[float, float], ...]:
    return ((float("inf"), rate),)


# 2025/2026 published state rate tables (single & MFJ where distinct).
# Thresholds are scaled by cumulative inflation after STATE_TAX_BASE_YEAR.
STATE_SCHEDULES: Dict[str, StateSchedule] = {
    # Flat-rate states
    "AZ": StateSchedule("Arizona", 15_000, 30_000, _flat(0.025)),
    "CO": StateSchedule("Colorado", 15_000, 30_000, _flat(0.044)),
    "GA": StateSchedule("Georgia", 12_000, 24_000, _flat(0.0539)),
    "IA": StateSchedule("Iowa", 15_000, 30_000, _flat(0.038)),
    "ID": StateSchedule("Idaho", 15_000, 30_000, _flat(0.05695)),
    "IL": StateSchedule("Illinois", 2_775, 5_550, _flat(0.0495)),
    "IN": StateSchedule("Indiana", 1_000, 2_000, _flat(0.03)),
    "KY": StateSchedule("Kentucky", 3_270, 6_540, _flat(0.04)),
    "LA": StateSchedule("Louisiana", 12_500, 25_000, _flat(0.03)),
    "MA": StateSchedule(
        "Massachusetts",
        4_400,
        8_800,
        _flat(0.05),
        surtax_threshold=1_083_150.0,
        surtax_rate=0.04,
        notes="Includes 4% millionaires surtax above indexed threshold.",
    ),
    "MI": StateSchedule("Michigan", 5_600, 11_200, _flat(0.0425)),
    "MS": StateSchedule(
        "Mississippi",
        2_300,
        4_600,
        ((10_000, 0.0), (float("inf"), 0.044)),
    ),
    "NC": StateSchedule("North Carolina", 12_750, 25_500, _flat(0.0425)),
    "PA": StateSchedule("Pennsylvania", 0.0, 0.0, _flat(0.0307)),
    "UT": StateSchedule("Utah", 0.0, 0.0, _flat(0.0455)),
    # Progressive states + DC
    "CT": StateSchedule(
        "Connecticut",
        0.0,
        0.0,
        (
            (10_000, 0.02),
            (50_000, 0.045),
            (100_000, 0.055),
            (200_000, 0.06),
            (250_000, 0.065),
            (500_000, 0.069),
            (float("inf"), 0.0699),
        ),
        (
            (20_000, 0.02),
            (100_000, 0.045),
            (200_000, 0.055),
            (400_000, 0.06),
            (500_000, 0.065),
            (1_000_000, 0.069),
            (float("inf"), 0.0699),
        ),
    ),
    "DC": StateSchedule(
        "District of Columbia",
        15_000,
        30_000,
        (
            (10_000, 0.04),
            (40_000, 0.06),
            (60_000, 0.065),
            (250_000, 0.085),
            (500_000, 0.0925),
            (1_000_000, 0.0975),
            (float("inf"), 0.1075),
        ),
    ),
    "MD": StateSchedule(
        "Maryland",
        2_700,
        5_450,
        (
            (1_000, 0.02),
            (2_000, 0.03),
            (3_000, 0.04),
            (100_000, 0.0475),
            (125_000, 0.05),
            (150_000, 0.0525),
            (250_000, 0.055),
            (float("inf"), 0.0575),
        ),
        (
            (1_000, 0.02),
            (2_000, 0.03),
            (3_000, 0.04),
            (150_000, 0.0475),
            (175_000, 0.05),
            (225_000, 0.0525),
            (300_000, 0.055),
            (float("inf"), 0.0575),
        ),
    ),
    "MN": StateSchedule(
        "Minnesota",
        14_950,
        29_900,
        (
            (32_570, 0.0535),
            (106_990, 0.068),
            (198_630, 0.0785),
            (float("inf"), 0.0985),
        ),
        (
            (47_620, 0.0535),
            (189_180, 0.068),
            (330_410, 0.0785),
            (float("inf"), 0.0985),
        ),
    ),
    "NJ": StateSchedule(
        "New Jersey",
        1_000,
        2_000,
        (
            (20_000, 0.014),
            (35_000, 0.0175),
            (40_000, 0.035),
            (75_000, 0.05525),
            (500_000, 0.0637),
            (1_000_000, 0.0897),
            (float("inf"), 0.1075),
        ),
        (
            (20_000, 0.014),
            (50_000, 0.0175),
            (70_000, 0.0245),
            (80_000, 0.035),
            (150_000, 0.05525),
            (500_000, 0.0637),
            (1_000_000, 0.0897),
            (float("inf"), 0.1075),
        ),
    ),
    "NY": StateSchedule(
        "New York",
        8_000,
        16_050,
        (
            (8_500, 0.04),
            (11_700, 0.045),
            (13_900, 0.0525),
            (80_650, 0.055),
            (215_400, 0.06),
            (1_077_550, 0.0685),
            (5_000_000, 0.0965),
            (25_000_000, 0.103),
            (float("inf"), 0.109),
        ),
        (
            (17_150, 0.04),
            (23_600, 0.045),
            (27_900, 0.0525),
            (161_550, 0.055),
            (323_200, 0.06),
            (2_155_350, 0.0685),
            (5_000_000, 0.0965),
            (25_000_000, 0.103),
            (float("inf"), 0.109),
        ),
    ),
    "OH": StateSchedule(
        "Ohio",
        0.0,
        0.0,
        (
            (26_050, 0.0),
            (100_000, 0.0275),
            (float("inf"), 0.035),
        ),
    ),
    "OR": StateSchedule(
        "Oregon",
        2_800,
        5_600,
        (
            (4_400, 0.0475),
            (11_050, 0.0675),
            (125_000, 0.0875),
            (float("inf"), 0.099),
        ),
        (
            (8_800, 0.0475),
            (22_100, 0.0675),
            (250_000, 0.0875),
            (float("inf"), 0.099),
        ),
    ),
    "VA": StateSchedule(
        "Virginia",
        8_500,
        17_000,
        (
            (3_000, 0.02),
            (5_000, 0.03),
            (17_000, 0.05),
            (float("inf"), 0.0575),
        ),
    ),
    "WI": StateSchedule(
        "Wisconsin",
        13_230,
        24_490,
        (
            (14_680, 0.035),
            (29_370, 0.044),
            (323_290, 0.053),
            (float("inf"), 0.0765),
        ),
        (
            (19_580, 0.035),
            (39_150, 0.044),
            (431_060, 0.053),
            (float("inf"), 0.0765),
        ),
    ),
}


def state_tax_tier(state: str) -> StateTaxTier:
    """Return the modeling tier for a 2-letter US state code."""
    code = str(state or "").strip().upper()
    if code == "CA":
        return "full"
    if code in NO_INCOME_TAX_STATES:
        return "no_income_tax"
    if code in STATE_SCHEDULES:
        return "simplified"
    return "unmodeled"


def state_tax_warning(state: str) -> Optional[str]:
    """Return an honest model warning for *state*, or None for CA and pure zero-tax states."""
    code = str(state or "").strip().upper()
    tier = state_tax_tier(code)
    if tier == "full":
        return None
    if tier == "no_income_tax":
        if code == "WA":
            return (
                "Washington has no broad state income tax; the model applies Washington's "
                "7% long-term capital gains excise tax above the indexed annual exemption."
            )
        return None
    if tier == "simplified":
        sched = STATE_SCHEDULES[code]
        extra = f" {sched.notes}" if sched.notes else ""
        return (
            f"State income tax for {sched.name} ({code}) uses a simplified {STATE_TAX_BASE_YEAR} "
            f"schedule with standard deductions. Local/city taxes and state-specific retirement "
            f"income exclusions are not modeled.{extra}"
        )
    return (
        f"State income tax is not modeled for {code or 'the selected state'}. "
        "This plan omits state income tax for the selected state; results are incomplete for that component."
    )


def _scaled_brackets(
    raw: Sequence[Tuple[float, float]], scale: float
) -> List[Bracket]:
    return [
        Bracket(upper=float("inf") if upper_raw == float("inf") else upper_raw * scale, rate=rate)
        for upper_raw, rate in raw
    ]


def calculate_other_state_tax(
    state: str,
    ordinary_income: float,
    capital_gains: float,
    status: FilingStatus,
    year: int,
    inflation_rate: float = 0.025,
) -> float:
    """Compute nominal state income tax for any non-California state.

    Returns 0.0 for zero-income-tax states (except WA LTCG excise tax) and
    unmodeled states.
    """
    code = str(state or "").strip().upper()
    if code == "CA":
        return 0.0

    years_past = max(0, year - STATE_TAX_BASE_YEAR)
    scale = (1.0 + max(0.0, inflation_rate)) ** years_past

    if code == "WA":
        exemption = WA_LTCG_EXEMPTION_2025 * scale
        return WA_LTCG_RATE * max(0.0, capital_gains - exemption)

    if code in NO_INCOME_TAX_STATES:
        return 0.0

    sched = STATE_SCHEDULES.get(code)
    if sched is None:
        return 0.0

    is_mfj = status in (FilingStatus.MFJ, FilingStatus.QSS)
    raw_brackets = (
        sched.brackets_mfj
        if (is_mfj and sched.brackets_mfj is not None)
        else sched.brackets_single
    )
    std_ded = (sched.std_deduction_mfj if is_mfj else sched.std_deduction_single) * scale
    gross = max(0.0, ordinary_income + capital_gains)
    taxable = max(0.0, gross - std_ded)
    tax = bracket_tax(taxable, _scaled_brackets(raw_brackets, scale))
    if sched.surtax_threshold is not None and sched.surtax_rate > 0:
        tax += sched.surtax_rate * max(0.0, taxable - sched.surtax_threshold * scale)
    return tax
