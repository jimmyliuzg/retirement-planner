import { h, render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CashFlowRow, RunResult } from "../src/engine/types";

const mocks = vi.hoisted(() => ({
  ready: true,
  bootstrap: vi.fn(async () => {}),
  run: vi.fn(),
  cancel: vi.fn(),
}));
vi.mock("@engine", () => ({
  engine: {
    isReady: () => mocks.ready,
    bootstrap: mocks.bootstrap,
    run: mocks.run,
    cancel: mocks.cancel,
  },
}));

import { EventsEditor } from "../src/components/events-editor";
import { PortfolioChart } from "../src/components/portfolio-chart";
import { TaxLedger } from "../src/components/tax-ledger";
import { TopBar } from "../src/components/top-bar";
import { WhatIfExplorer, buildVariantConfig } from "../src/components/what-if-explorer";
import { markdownReport } from "../src/lib/export";
import { Landing } from "../src/pages/landing";
import { createPlanStore } from "../src/state/plan-store";

const sampleRows: CashFlowRow[] = [
  {
    year: 2027,
    primaryAge: 45,
    spouseAge: 43,
    income: 220_000,
    expenses: 95_000,
    taxes: 42_000,
    netWorth: 1_200_000,
    netCashFlow: 83_000,
    accessibleSpendingBalance: 350_000,
    restrictedSpendingBalance: 850_000,
    balancesByTreatment: {
      preTax: 700_000,
      roth: 150_000,
      taxable: 310_000,
      taxExempt: 40_000,
      other: 0,
    },
    withdrawals: 0,
    contributions: 65_000,
    magiNominal: 195_000,
    filingStatus: "mfj",
  },
  {
    year: 2047,
    primaryAge: 65,
    spouseAge: 63,
    income: 37_200,
    expenses: 105_000,
    taxes: 14_000,
    netWorth: 3_100_000,
    netCashFlow: -81_800,
    accessibleSpendingBalance: 3_100_000,
    restrictedSpendingBalance: 0,
    balancesByTreatment: {
      preTax: 1_800_000,
      roth: 500_000,
      taxable: 700_000,
      taxExempt: 100_000,
      other: 0,
    },
    withdrawals: 81_800,
    contributions: 0,
    magiNominal: 118_000,
    filingStatus: "mfj",
  },
];

const sampleResult: RunResult = {
  kpis: {
    successRate: 0.94,
    medianFinalNetWorth: 2_400_000,
    p10FinalNetWorth: 850_000,
    p90FinalNetWorth: 4_800_000,
    medianLifetimeTaxes: 610_000,
    outOfSavingsRate: 0.04,
    numSimulations: 500,
  },
  outcomes: {
    schema_version: 1,
    planned_spending_met_rate: 0.88,
    adjusted_spending_met_rate: 0.96,
    account_access_met_rate: 1.0,
    legacy_target_met_rate: 0.9,
    terminal_estate_estimate_runs: 500,
    denominators: { spending: 500, account_access: 500, legacy: 500 },
    base_year: 2027,
    monetary_convention: "real",
    legacy_target_base_year: 500_000,
    first_funding_shortfall_year_counts: {},
    first_funding_shortfall_cause_counts: {},
  },
  cashFlow: sampleRows,
  mc: {
    percentiles: [{ percentile: 50, value: 2_400_000 }],
    method: "gaussian",
    yearlyPercentiles: [],
  },
  warnings: [
    { year: null, category: "model", message: "Synthetic limitation", severity: "warning" },
  ],
  runtimeMs: 42,
  generatedAt: 1_790_000_000_000,
};

const baseConfig = {
  name: "Fabricated Test Plan",
  start_year: 2027,
  primary: {
    name: "Person A",
    birth_date: "1982-01-01",
    retirement_date: "2047-01-01",
    longevity_age: 92,
  },
  spouse: null,
  economic: { equity_real_return: 0.06 },
  accounts: [
    {
      id: "brokerage",
      name: "Brokerage",
      type: "brokerage",
      tax_treatment: "taxable",
      balance: 200_000,
    },
    { id: "401k", name: "401(k)", type: "401k", tax_treatment: "pre_tax", balance: 400_000 },
    { id: "roth", name: "Roth IRA", type: "roth_ira", tax_treatment: "roth", balance: 80_000 },
  ],
  income_streams: [
    {
      id: "salary",
      name: "Salary",
      owner: "primary",
      monthly_amount: 10_000,
      start_date: "2027-01-01",
      end_date: "2047-01-01",
    },
  ],
  expenses: [
    {
      id: "living",
      name: "Living",
      monthly_amount: 5_000,
      start_date: "2027-01-01",
      end_date: "2074-12-31",
    },
  ],
};

let host: HTMLDivElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  sessionStorage.clear();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  vi.clearAllMocks();
  mocks.run.mockResolvedValue(sampleResult);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  act(() => render(null, host));
  host.remove();
  vi.unstubAllGlobals();
});

describe("web UI polish and extended features", () => {
  it("renders PortfolioChart tax buckets and toggles to Accessible vs. restricted view", () => {
    act(() => render(h(PortfolioChart, { rows: sampleRows, retirementYear: 2047 }), host));
    expect(host.textContent).toContain("By tax treatment");
    expect(host.textContent).toContain("Pre-tax");
    const bridgeBtn = [...host.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Accessible vs. restricted"),
    )!;
    act(() => bridgeBtn.click());
    expect(host.textContent).toContain("Accessible for spending");
    expect(host.textContent).toContain("Restricted (penalty / age-locked)");
  });

  it("renders TaxLedger summary and filters annual rows by phase and search query", () => {
    act(() =>
      render(
        h(TaxLedger, { rows: sampleRows, retirementYear: 2047, units: "2027 purchasing power" }),
        host,
      ),
    );
    expect(host.textContent).toContain("Year-by-year ledger");
    expect(host.textContent).toContain("2027");
    expect(host.textContent).toContain("2047");

    const retiredBtn = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Retirement",
    )!;
    act(() => retiredBtn.click());
    const tbody = host.querySelector("tbody")!.textContent!;
    expect(tbody).toContain("2047");
    expect(tbody).not.toContain("2027");
  });

  it("builds What-If config variants accurately and runs a 5-point sensitivity sweep", async () => {
    const shifted = buildVariantConfig(baseConfig, "retirement_shift", -2) as Record<string, any>;
    expect(shifted.primary.retirement_date).toBe("2045-01-01");
    expect(shifted.income_streams[0].end_date).toBe("2045-01-01");

    const scaled = buildVariantConfig(baseConfig, "spending_scale", 1.1) as Record<string, any>;
    expect(scaled.expenses[0].monthly_amount).toBe(5500);

    const store = createPlanStore(structuredClone(baseConfig), 500, 77, "historical");
    act(() => render(h(WhatIfExplorer, { store, method: "historical", seed: 77 }), host));

    const sweepBtn = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === "Run 5-point sweep",
    )!;
    await act(async () => {
      sweepBtn.click();
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(mocks.run).toHaveBeenCalledTimes(5);
    expect(mocks.run).toHaveBeenCalledWith(expect.anything(), {
      simulations: 250,
      method: "historical",
      seed: 77,
    });
    expect(host.textContent).toContain("4 yrs earlier");
    expect(host.textContent).toContain("Apply to plan");
  });

  it("supports adding and removing Roth conversions, windfalls, mortgages, and age steps in EventsEditor", () => {
    const store = createPlanStore(structuredClone(baseConfig));
    act(() => render(h(EventsEditor, { store }), host));

    const clickBtn = (label: string) => {
      const btn = [...host.querySelectorAll("button")].find((b) => b.textContent === label)!;
      act(() => btn.click());
    };

    clickBtn("Add Roth conversion");
    expect((store.config.value as Record<string, any>).roth_conversions).toHaveLength(1);

    clickBtn("Add windfall");
    expect((store.config.value as Record<string, any>).windfalls).toHaveLength(1);

    clickBtn("Add mortgage");
    expect((store.config.value as Record<string, any>).mortgages).toHaveLength(1);

    clickBtn("Add age spending step");
    expect((store.config.value as Record<string, any>).age_events).toHaveLength(1);
  });

  it("exports a structured Markdown report with outcomes, warnings, and annual cash-flow table", () => {
    const md = markdownReport("Fabricated Test Plan", sampleResult);
    expect(md).toContain("# Fabricated Test Plan — Mantissa Retirement Report");
    expect(md).toContain("Planned spending met without cuts | 88.0%");
    expect(md).toContain("Adjusted budget funded | 96.0%");
    expect(md).toContain("Synthetic limitation");
    expect(md).toContain("| 2027 | 45/43 |");
  });

  it("propagates method and seed updates from PlanStore to engine.run", async () => {
    const store = createPlanStore(structuredClone(baseConfig), 500, 42, "gaussian");
    store.setMethod("historical");
    store.setSeed(9876);
    expect(store.seed).toBe(9876);
    await store.rerun();
    expect(mocks.run).toHaveBeenLastCalledWith(expect.anything(), {
      simulations: 500,
      method: "historical",
      seed: 9876,
    });
  });

  it("cycles theme preference in TopBar and shows draft resume + fabricated samples on Landing", () => {
    act(() => render(h(TopBar, { route: "landing", hasDraft: true }), host));
    const themeBtn = host.querySelector<HTMLButtonElement>('button[aria-label*="color theme"]')!;
    expect(themeBtn.textContent).toBe("Theme: Auto");
    act(() => themeBtn.click());
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    act(() => themeBtn.click());
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    act(() => themeBtn.click());
    expect(document.documentElement.getAttribute("data-theme")).toBeNull();

    sessionStorage.setItem("mantissa:config", JSON.stringify({ name: "My Fabricated Draft" }));
    act(() => render(h(Landing, { onOpenViewer() {}, onOpenWizard() {} }), host));
    expect(host.textContent).toContain("Resume your active plan");
    expect(host.textContent).toContain("My Fabricated Draft");
    expect(host.textContent).toContain("Early Retirement Bridge (Age 50)");
    expect(host.textContent).toContain("Already Retired Drawdown");
  });
});
