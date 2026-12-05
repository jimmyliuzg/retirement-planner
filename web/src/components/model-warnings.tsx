import type { Warning } from "../engine/types";

export function ModelWarnings({ warnings }: { warnings: Warning[] }) {
  if (!warnings?.length) return null;
  return (
    <section class="panel panel--warnings" aria-label="Model limitations">
      <h2>
        Model limitations <span class="pill">{warnings.length}</span>
      </h2>
      <ul>
        {warnings.map((warning) => (
          <li key={`${warning.category}-${warning.year ?? "all"}-${warning.message}`}>
            {warning.message}
          </li>
        ))}
      </ul>
    </section>
  );
}
