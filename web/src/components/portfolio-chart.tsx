import type { CashFlowRow } from "@engine";
import { useState } from "preact/hooks";
import { nearestIndex, useElementWidth, xTickIndices } from "../lib/chart-utils";
import { fmtMoney, fmtPct } from "../lib/format";
import { ChartTooltip } from "./chart-tooltip";

interface PortfolioChartProps {
  rows: CashFlowRow[];
  retirementYear?: number;
}

type ViewMode = "tax" | "access";

const H = 260;
const M = { top: 20, right: 16, bottom: 28, left: 60 };

const TAX_BUCKETS = [
  { key: "taxable", label: "Taxable", color: "var(--acct-taxable)" },
  { key: "preTax", label: "Pre-tax", color: "var(--acct-pre-tax)" },
  { key: "roth", label: "Roth", color: "var(--acct-roth)" },
  { key: "taxExempt", label: "Tax-exempt / HSA", color: "var(--acct-exempt)" },
  { key: "other", label: "Other", color: "var(--acct-other)" },
] as const;

export function PortfolioChart({ rows, retirementYear }: PortfolioChartProps) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>(880);
  const [cursor, setCursor] = useState<number | null>(null);
  const [mode, setMode] = useState<ViewMode>("tax");

  const hasTaxBuckets = rows.some((r) => r.balancesByTreatment !== undefined);
  const hasAccess = rows.some(
    (r) =>
      typeof r.accessibleSpendingBalance === "number" &&
      typeof r.restrictedSpendingBalance === "number",
  );

  if (rows.length === 0 || (!hasTaxBuckets && !hasAccess)) {
    return (
      <p class="muted small">
        Account balance breakdown is unavailable in this saved snapshot. Rerun the projection to
        generate it.
      </p>
    );
  }

  const effectiveMode: ViewMode =
    mode === "access" && hasAccess ? "access" : hasTaxBuckets ? "tax" : "access";

  const innerW = width - M.left - M.right;
  const innerH = H - M.top - M.bottom;
  const groupW = innerW / rows.length;
  const barW = Math.max(2, Math.min(groupW * 0.65, 20));
  const xAt = (i: number) => M.left + (i + 0.5) * groupW;

  const totals = rows.map((row) => {
    if (effectiveMode === "access") {
      return (
        Math.max(0, row.accessibleSpendingBalance ?? 0) +
        Math.max(0, row.restrictedSpendingBalance ?? 0)
      );
    }
    const b = row.balancesByTreatment;
    if (!b) return Math.max(0, row.netWorth);
    return (
      Math.max(0, b.taxable) +
      Math.max(0, b.preTax) +
      Math.max(0, b.roth) +
      Math.max(0, b.taxExempt) +
      Math.max(0, b.other)
    );
  });

  const maxY = Math.max(...totals, 1) * 1.06;
  const yAt = (v: number) => M.top + innerH - (v / maxY) * innerH;
  const yTicks = [0, maxY / 2, maxY];
  const xTicks = xTickIndices(rows.length, innerW);
  const retirementIndex =
    retirementYear !== undefined ? rows.findIndex((r) => r.year === retirementYear) : -1;

  const idx = cursor;
  const cur = idx !== null ? rows[idx] : undefined;

  function onPointerMove(e: PointerEvent) {
    const rect = (e.currentTarget as SVGElement).getBoundingClientRect();
    setCursor(nearestIndex(e.clientX - rect.left - M.left, innerW, rows.length));
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = rows.length - 1;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setCursor((c) => Math.max(0, (c ?? Math.floor(last / 2)) - 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setCursor((c) => Math.min(last, (c ?? Math.floor(last / 2)) + 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setCursor(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setCursor(last);
    } else if (e.key === "Escape") {
      setCursor(null);
    }
  }

  return (
    <div>
      {hasTaxBuckets && hasAccess && (
        <div class="plan-toolbar__group" style={{ marginBottom: "8px" }}>
          <button
            type="button"
            class={`btn btn--sm ${effectiveMode === "tax" ? "btn--primary" : ""}`}
            aria-pressed={effectiveMode === "tax"}
            onClick={() => setMode("tax")}
          >
            By tax treatment
          </button>
          <button
            type="button"
            class={`btn btn--sm ${effectiveMode === "access" ? "btn--primary" : ""}`}
            aria-pressed={effectiveMode === "access"}
            onClick={() => setMode("access")}
          >
            Accessible vs. restricted bridge
          </button>
        </div>
      )}

      <div class="chart-legend">
        {effectiveMode === "tax" ? (
          TAX_BUCKETS.map((b) => (
            <span key={b.key} class="legend-item">
              <span class="legend-swatch" style={{ background: b.color }} aria-hidden="true" />
              {b.label}
            </span>
          ))
        ) : (
          <>
            <span class="legend-item">
              <span
                class="legend-swatch"
                style={{ background: "var(--good)" }}
                aria-hidden="true"
              />
              Accessible for spending
            </span>
            <span class="legend-item">
              <span
                class="legend-swatch"
                style={{ background: "var(--acct-pre-tax)" }}
                aria-hidden="true"
              />
              Restricted (penalty / age-locked)
            </span>
          </>
        )}
      </div>

      <div class="chart-wrap" ref={wrapRef}>
        <svg
          width={width}
          height={H}
          viewBox={`0 0 ${width} ${H}`}
          role="img"
          aria-label={`Portfolio composition over ${rows.length} years. Focus and use arrow keys to inspect individual years.`}
          class="chart"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Interactive keyboard cursor lets keyboard users inspect individual years.
          tabIndex={0}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setCursor(null)}
          onKeyDown={onKeyDown}
          onBlur={() => setCursor(null)}
        >
          {yTicks.map((v) => (
            <line
              key={v}
              x1={M.left}
              x2={width - M.right}
              y1={yAt(v)}
              y2={yAt(v)}
              stroke="currentColor"
              stroke-opacity="0.1"
            />
          ))}

          {rows.map((row, i) => {
            const x = xAt(i) - barW / 2;
            const segments: Array<{ key: string; value: number; color: string }> =
              effectiveMode === "access"
                ? [
                    {
                      key: "accessible",
                      value: Math.max(0, row.accessibleSpendingBalance ?? 0),
                      color: "var(--good)",
                    },
                    {
                      key: "restricted",
                      value: Math.max(0, row.restrictedSpendingBalance ?? 0),
                      color: "var(--acct-pre-tax)",
                    },
                  ]
                : TAX_BUCKETS.map((bucket) => ({
                    key: bucket.key,
                    value: Math.max(0, row.balancesByTreatment?.[bucket.key] ?? 0),
                    color: bucket.color,
                  }));

            let acc = 0;
            return (
              <g key={row.year}>
                {segments.map((seg) => {
                  if (seg.value <= 0) return null;
                  const yTop = yAt(acc + seg.value);
                  const yBot = yAt(acc);
                  acc += seg.value;
                  return (
                    <rect
                      key={seg.key}
                      x={x}
                      y={yTop}
                      width={barW}
                      height={Math.max(0, yBot - yTop)}
                      fill={seg.color}
                      fill-opacity="0.86"
                    />
                  );
                })}
              </g>
            );
          })}

          {retirementIndex >= 0 && (
            <g>
              <line
                x1={xAt(retirementIndex)}
                x2={xAt(retirementIndex)}
                y1={M.top}
                y2={H - M.bottom}
                stroke="currentColor"
                stroke-dasharray="4 4"
                opacity="0.5"
              />
              <text
                x={xAt(retirementIndex)}
                y={M.top - 5}
                text-anchor="middle"
                font-size="10"
                fill="currentColor"
              >
                Retirement
              </text>
            </g>
          )}

          {cur && idx !== null && (
            <line x1={xAt(idx)} x2={xAt(idx)} y1={M.top} y2={H - M.bottom} class="chart-guide" />
          )}

          {yTicks.map((v) => (
            <text
              key={v}
              x={M.left - 6}
              y={yAt(v) + 3}
              text-anchor="end"
              font-size="10"
              fill="currentColor"
            >
              {fmtMoney(v)}
            </text>
          ))}

          {xTicks.map((i) => {
            const row = rows[i];
            if (!row) return null;
            return (
              <text
                key={i}
                x={xAt(i)}
                y={H - 8}
                text-anchor="middle"
                font-size="10"
                fill="currentColor"
              >
                {row.year}
              </text>
            );
          })}
        </svg>

        {cur && idx !== null && (
          <ChartTooltip
            x={xAt(idx)}
            chartWidth={width}
            title={`${cur.year} · age ${cur.primaryAge}`}
            rows={
              effectiveMode === "access"
                ? [
                    {
                      label: "Accessible",
                      value: fmtMoney(cur.accessibleSpendingBalance ?? 0),
                      color: "var(--good)",
                    },
                    {
                      label: "Restricted",
                      value: fmtMoney(cur.restrictedSpendingBalance ?? 0),
                      color: "var(--acct-pre-tax)",
                    },
                    {
                      label: "Accessible share",
                      value: fmtPct(
                        (cur.accessibleSpendingBalance ?? 0) /
                          Math.max(
                            1,
                            (cur.accessibleSpendingBalance ?? 0) +
                              (cur.restrictedSpendingBalance ?? 0),
                          ),
                      ),
                    },
                  ]
                : [
                    ...TAX_BUCKETS.filter((b) => (cur.balancesByTreatment?.[b.key] ?? 0) > 0).map(
                      (b) => ({
                        label: b.label,
                        value: fmtMoney(cur.balancesByTreatment?.[b.key] ?? 0),
                        color: b.color,
                      }),
                    ),
                    { label: "Total net worth", value: fmtMoney(cur.netWorth) },
                  ]
            }
          />
        )}
      </div>
    </div>
  );
}
