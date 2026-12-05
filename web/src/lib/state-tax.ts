export type StateTaxTier = "full" | "no_income_tax" | "simplified" | "unmodeled";

const NO_INCOME_TAX_STATES = new Set(["AK", "FL", "NH", "NV", "SD", "TN", "TX", "WA", "WY"]);

const SIMPLIFIED_STATES = new Set([
  "AZ",
  "CO",
  "CT",
  "DC",
  "GA",
  "IA",
  "ID",
  "IL",
  "IN",
  "KY",
  "LA",
  "MA",
  "MD",
  "MI",
  "MN",
  "MS",
  "NC",
  "NJ",
  "NY",
  "OH",
  "OR",
  "PA",
  "UT",
  "VA",
  "WI",
]);

export function stateTaxTier(state: string): StateTaxTier {
  const code = state.trim().toUpperCase();
  if (code === "CA") return "full";
  if (NO_INCOME_TAX_STATES.has(code)) return "no_income_tax";
  if (SIMPLIFIED_STATES.has(code)) return "simplified";
  return "unmodeled";
}

export function stateTaxNotice(state: string): string | null {
  const code = state.trim().toUpperCase();
  if (!code) return null;
  const tier = stateTaxTier(code);
  if (tier === "full") return null;
  if (tier === "no_income_tax") {
    if (code === "WA") {
      return "Washington has no ordinary state income tax. Washington's 7% capital-gains excise tax above the indexed exemption is modeled.";
    }
    return null;
  }
  if (tier === "simplified") {
    return `State income tax for ${code} uses a simplified schedule with standard deductions. Local/city taxes and state-specific retirement exclusions are not modeled.`;
  }
  return `State income tax is not modeled for ${code} and will be zero. Federal taxes are still modeled. Results may overstate available spending.`;
}
