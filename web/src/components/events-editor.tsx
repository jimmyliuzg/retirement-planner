import { getPath, setPath } from "../lib/config-edit";
import { type ConfigObject, items, nextItemId, removeListItem } from "../lib/guided-editor";
import type { PlanStore } from "../state/plan-store";
import { Field } from "./config-drawer";

export function EventsEditor({ store }: { store: PlanStore }) {
  const config = store.config.value;
  const startYear = Number(getPath(config, "start_year")) || new Date().getFullYear() + 1;
  const accounts = items(config, "accounts");
  const expenses = items(config, "expenses");

  const mortgages = items(config, "mortgages");
  const conversions = items(config, "roth_conversions");
  const windfalls = items(config, "windfalls");
  const ageEvents = items(config, "age_events");

  const preTaxAccounts = accounts.filter(
    (a) => a.tax_treatment === "pre_tax" || ["401k", "trad_ira"].includes(String(a.type)),
  );
  const rothAccounts = accounts.filter(
    (a) => a.tax_treatment === "roth" || ["roth_ira", "roth_401k"].includes(String(a.type)),
  );
  const taxableAccounts = accounts.filter(
    (a) => a.tax_treatment === "taxable" && !["real_estate", "vehicle"].includes(String(a.type)),
  );
  const realEstateAccounts = accounts.filter((a) => a.type === "real_estate");

  const totalCount = mortgages.length + conversions.length + windfalls.length + ageEvents.length;

  return (
    <details>
      <summary>
        <strong>Events, conversions &amp; debts</strong>{" "}
        <span class="muted small">({totalCount})</span>
      </summary>
      <p class="muted small">
        Model mortgages, scheduled Roth conversions, one-time windfalls, and age-triggered spending
        changes (such as healthcare at 65).
      </p>

      {/* Roth conversions */}
      <details>
        <summary>
          Roth conversions <span class="muted small">({conversions.length})</span>
        </summary>
        {conversions.map((item, index) => {
          const prefix = `roth_conversions.${index}`;
          return (
            <fieldset key={String(item.id ?? index)}>
              <legend>{String(item.name ?? `Conversion ${index + 1}`)}</legend>
              <Field store={store} field={{ path: `${prefix}.name`, label: "Label" }} />
              <Field
                store={store}
                field={{
                  path: `${prefix}.source_account`,
                  label: "From pre-tax account",
                  kind: "select",
                  options: (preTaxAccounts.length ? preTaxAccounts : accounts).map((a) => ({
                    value: String(a.id),
                    label: String(a.name ?? a.id),
                  })),
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.target_account`,
                  label: "To Roth account",
                  kind: "select",
                  options: (rothAccounts.length ? rothAccounts : accounts).map((a) => ({
                    value: String(a.id),
                    label: String(a.name ?? a.id),
                  })),
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.annual_amount`,
                  label: "Annual amount ($)",
                  kind: "number",
                  min: 0,
                }}
              />
              <Field
                store={store}
                field={{ path: `${prefix}.start_date`, label: "Start date", kind: "date" }}
              />
              <Field
                store={store}
                field={{ path: `${prefix}.end_date`, label: "End date", kind: "date" }}
              />
              <button
                type="button"
                onClick={() =>
                  store.replaceConfig(removeListItem(config, "roth_conversions", index))
                }
              >
                Remove conversion
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          disabled={accounts.length === 0}
          onClick={() => {
            const sourceId = String(preTaxAccounts[0]?.id ?? accounts[0]?.id ?? "");
            const targetId = String(rothAccounts[0]?.id ?? accounts[0]?.id ?? "");
            const next: ConfigObject = {
              id: nextItemId(conversions, "roth_conv"),
              name: "Roth conversion schedule",
              source_account: sourceId,
              target_account: targetId,
              annual_amount: 40_000,
              start_date: `${startYear}-01-01`,
              end_date: `${startYear + 4}-12-31`,
            };
            store.setConfigField("roth_conversions", [...conversions, next]);
          }}
        >
          Add Roth conversion
        </button>
      </details>

      {/* Windfalls */}
      <details>
        <summary>
          Windfalls <span class="muted small">({windfalls.length})</span>
        </summary>
        {windfalls.map((item, index) => {
          const prefix = `windfalls.${index}`;
          return (
            <fieldset key={String(item.id ?? index)}>
              <legend>{String(item.name ?? `Windfall ${index + 1}`)}</legend>
              <Field store={store} field={{ path: `${prefix}.name`, label: "Name" }} />
              <Field
                store={store}
                field={{ path: `${prefix}.amount`, label: "Amount ($)", kind: "number", min: 0 }}
              />
              <Field
                store={store}
                field={{ path: `${prefix}.date`, label: "Date", kind: "date" }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.goes_to_account`,
                  label: "Deposit into",
                  kind: "select",
                  optional: true,
                  options: [
                    { value: "", label: "Automatic taxable destination" },
                    ...(taxableAccounts.length ? taxableAccounts : accounts).map((a) => ({
                      value: String(a.id),
                      label: String(a.name ?? a.id),
                    })),
                  ],
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.is_taxable`,
                  label: "Taxable event",
                  kind: "checkbox",
                  fallback: false,
                }}
              />
              <button
                type="button"
                onClick={() => store.replaceConfig(removeListItem(config, "windfalls", index))}
              >
                Remove windfall
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          onClick={() => {
            const next: ConfigObject = {
              id: nextItemId(windfalls, "windfall"),
              name: "One-time windfall",
              amount: 50_000,
              date: `${startYear + 2}-01-01`,
              goes_to_account: String(taxableAccounts[0]?.id ?? ""),
              is_taxable: false,
            };
            store.setConfigField("windfalls", [...windfalls, next]);
          }}
        >
          Add windfall
        </button>
      </details>

      {/* Mortgages */}
      <details>
        <summary>
          Mortgages <span class="muted small">({mortgages.length})</span>
        </summary>
        {mortgages.map((item, index) => {
          const prefix = `mortgages.${index}`;
          return (
            <fieldset key={String(item.id ?? index)}>
              <legend>{String(item.name ?? `Mortgage ${index + 1}`)}</legend>
              <Field store={store} field={{ path: `${prefix}.name`, label: "Mortgage name" }} />
              <Field
                store={store}
                field={{
                  path: `${prefix}.property_id`,
                  label: "Linked property",
                  kind: "select",
                  options: [
                    { value: "home", label: "home (default)" },
                    ...realEstateAccounts.map((a) => ({
                      value: String(a.id),
                      label: String(a.name ?? a.id),
                    })),
                  ],
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.balance`,
                  label: "Remaining balance ($)",
                  kind: "number",
                  min: 0,
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.interest_rate`,
                  label: "Interest rate (%)",
                  kind: "percent",
                  min: 0,
                  max: 30,
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.monthly_payment`,
                  label: "Monthly P&I payment ($)",
                  kind: "number",
                  min: 0,
                }}
              />
              <Field
                store={store}
                field={{ path: `${prefix}.start_date`, label: "Start date", kind: "date" }}
              />
              <Field
                store={store}
                field={{ path: `${prefix}.end_date`, label: "Payoff date", kind: "date" }}
              />
              <button
                type="button"
                onClick={() => store.replaceConfig(removeListItem(config, "mortgages", index))}
              >
                Remove mortgage
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          onClick={() => {
            const next: ConfigObject = {
              id: nextItemId(mortgages, "mortgage"),
              name: "Primary mortgage",
              property_id: String(realEstateAccounts[0]?.id ?? "home"),
              balance: 350_000,
              interest_rate: 0.055,
              monthly_payment: 2200,
              start_date: `${startYear}-01-01`,
              end_date: `${startYear + 20}-01-01`,
            };
            store.setConfigField("mortgages", [...mortgages, next]);
          }}
        >
          Add mortgage
        </button>
      </details>

      {/* Age-based spending events */}
      <details>
        <summary>
          Age-based spending steps <span class="muted small">({ageEvents.length})</span>
        </summary>
        {ageEvents.map((item, index) => {
          const prefix = `age_events.${index}`;
          return (
            <fieldset key={`${String(item.expense_id)}-${String(item.trigger_age)}-${index}`}>
              <legend>
                Age {String(item.trigger_age ?? "?")} · {String(item.expense_id ?? "expense")}
              </legend>
              <Field
                store={store}
                field={{
                  path: `${prefix}.trigger_age`,
                  label: "Primary trigger age",
                  kind: "number",
                  min: 18,
                  max: 115,
                  step: 1,
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.expense_id`,
                  label: "Expense to adjust",
                  kind: "select",
                  options: expenses.map((e) => ({
                    value: String(e.id),
                    label: String(e.name ?? e.id),
                  })),
                }}
              />
              <Field
                store={store}
                field={{
                  path: `${prefix}.new_monthly_amount`,
                  label: "New monthly amount ($)",
                  kind: "number",
                  min: 0,
                }}
              />
              <button
                type="button"
                onClick={() => {
                  const next = ageEvents.filter((_, i) => i !== index);
                  store.replaceConfig(setPath(config, "age_events", next));
                }}
              >
                Remove age step
              </button>
            </fieldset>
          );
        })}
        <button
          type="button"
          disabled={expenses.length === 0}
          onClick={() => {
            const targetExpense = expenses[0];
            if (!targetExpense) return;
            const next: ConfigObject = {
              trigger_age: 65,
              expense_id: String(targetExpense.id),
              new_monthly_amount: Number(targetExpense.monthly_amount ?? 1500),
              duration_years: -1,
            };
            store.setConfigField("age_events", [...ageEvents, next]);
          }}
        >
          Add age spending step
        </button>
      </details>
    </details>
  );
}
