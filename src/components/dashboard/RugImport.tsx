"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { previewRugImport, runRugImport, type PreviewRug, type RugImportState } from "@/app/dashboard/actions/rugImport";
import { rugImportTemplate } from "@/lib/catalogue/rugImport";
import { formatPrice } from "@/lib/format";

export function TemplateDownload() {
  return (
    <button
      type="button"
      className="btn"
      onClick={() => {
        const url = URL.createObjectURL(new Blob([rugImportTemplate()], { type: "text/csv;charset=utf-8" }));
        const a = Object.assign(document.createElement("a"), { href: url, download: "decorug-rug-import-template.csv" });
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      Download the template (CSV)
    </button>
  );
}

const STATUS_TEXT: Record<PreviewRug["status"], string> = {
  ready: "Will be imported",
  exists: "Skipped: already in the dashboard",
  error: "Not imported: fix the problems",
};
const STATUS_CLASS: Record<PreviewRug["status"], string> = {
  ready: "text-success",
  exists: "muted",
  error: "text-danger",
};

export function RugImport() {
  const [preview, checkFile, checking] = useActionState(previewRugImport, { ok: false } as RugImportState);
  const [outcome, importRugs, importing] = useActionState(runRugImport, { ok: false } as RugImportState);
  // The newest response decides what's shown. An import that fails outright keeps
  // the last check on screen and shows its error beside the Import button.
  const outcomeNewer = (outcome.at ?? 0) > (preview.at ?? 0);
  const latest = outcomeNewer && outcome.stage ? outcome : preview;
  const importError = outcomeNewer && !outcome.ok ? outcome.message : null;
  const [chosen, setChosen] = useState("");

  if (latest.stage === "done" && latest.ok) {
    return (
      <div className="card space-y-3 p-4">
        <p role="status" className="font-medium text-success">✓ {latest.message}</p>
        <p className="text-sm">Nothing is public yet. Open each rug to add photos and advice, then set it to Published.</p>
        <ul className="grid gap-1 text-sm sm:grid-cols-2">
          {latest.created?.map((r) => (
            <li key={r.id}>
              <Link href={`/dashboard/products/${r.id}`}>{r.name} →</Link>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2 pt-2">
          <Link href="/dashboard/rugs?filter=DRAFT" className="btn-primary">
            See draft rugs
          </Link>
          <button type="button" className="btn" onClick={() => window.location.reload()}>
            Import another file
          </button>
        </div>
      </div>
    );
  }

  const rugs = latest.rugs ?? [];
  const ready = rugs.filter((r) => r.status === "ready");
  const readySizes = ready.reduce((n, r) => n + r.sizes.length, 0);
  const hasPreview = latest.stage === "preview";

  return (
    <div className="space-y-6">
      <form action={checkFile} className="card space-y-3 p-4">
        <label className="block font-medium" htmlFor="rug-import-file">
          Your CSV file
        </label>
        <input id="rug-import-file" name="file" type="file" accept=".csv,text/csv,.tsv,.txt" required className="block text-sm" onChange={(e) => setChosen(e.target.files?.[0]?.name ?? "")} />
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={checking || importing}>
            {checking ? "Checking…" : "Check the file"}
          </button>
          <span className="text-sm muted">Nothing is saved until you confirm on the next step.</span>
        </div>
        {!latest.ok && latest.message && latest.stage !== "preview" && (
          <p role="alert" className="text-sm text-danger">
            {latest.message}
          </p>
        )}
        {chosen && checking && <p className="text-sm muted">Reading {chosen}…</p>}
      </form>

      {hasPreview && (
        <section className="space-y-4" aria-label="Check results">
          <h2 className="text-lg">
            Checked {latest.fileName ? <span className="font-mono text-base">{latest.fileName}</span> : "the file"}
          </h2>

          {!!latest.fileErrors?.length && (
            <div className="panel space-y-1 border-danger text-sm" role="alert">
              <p className="font-medium text-danger">The file can&apos;t be imported yet:</p>
              <ul className="list-disc pl-5">
                {latest.fileErrors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            </div>
          )}
          {!!latest.ignoredColumns?.length && (
            <p className="text-sm muted">Ignored columns (not recognised): {latest.ignoredColumns.join(", ")}</p>
          )}

          {rugs.length > 0 && (
            <>
              <p className="text-sm">
                <strong>{ready.length}</strong> {ready.length === 1 ? "rug" : "rugs"} ({readySizes} sizes) ready to import
                {rugs.length > ready.length && (
                  <>
                    {" · "}
                    {rugs.filter((r) => r.status === "exists").length} already in the dashboard ·{" "}
                    {rugs.filter((r) => r.status === "error").length} with problems
                  </>
                )}
              </p>
              {rugs.some((r) => r.notes.length) && (
                <p className="text-sm muted">
                  Grey notes show how words in your file were read, for example Ivory as Cream or Polypropylene as Synthetic. They
                  don&apos;t stop the import; you can change any of it on the rug&apos;s page afterwards.
                </p>
              )}
              <div className="overflow-x-auto">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Rug</th>
                      <th>Sizes</th>
                      <th>Result</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rugs.map((r) => (
                      <tr key={`${r.row}-${r.name}`}>
                        <td className="muted">{r.row}</td>
                        <td className="font-medium">{r.name}</td>
                        <td className="text-xs">
                          {r.sizes.map((s) => (
                            <div key={s.sku}>
                              {s.label} · <span className="font-mono">{s.sku}</span> · {s.stock} in stock
                              {s.price != null && <> · {formatPrice(s.price)}</>}
                            </div>
                          ))}
                        </td>
                        <td className={`text-sm ${STATUS_CLASS[r.status]}`}>
                          {STATUS_TEXT[r.status]}
                          {r.errors.length > 0 && (
                            <ul className="mt-1 list-disc pl-4 text-xs">
                              {r.errors.map((e) => (
                                <li key={e}>{e}</li>
                              ))}
                            </ul>
                          )}
                          {r.notes.length > 0 && (
                            <ul className="mt-1 list-disc pl-4 text-xs text-foreground opacity-70">
                              {r.notes.map((n) => (
                                <li key={n}>{n}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {ready.length > 0 && !latest.fileErrors?.length ? (
            <form action={importRugs} className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="csv" value={latest.csv ?? ""} />
              <button className="btn-primary" disabled={importing || checking}>
                {importing ? "Importing…" : `Import ${ready.length} ${ready.length === 1 ? "rug" : "rugs"} as drafts`}
              </button>
              <span className="text-sm muted">
                {rugs.length > ready.length ? "Rugs with problems are left out; fix them and upload the file again later. " : ""}
                Drafts aren&apos;t public until you publish them.
              </span>
              {importError && (
                <p role="alert" className="w-full text-sm text-danger">
                  {importError}
                </p>
              )}
            </form>
          ) : (
            <p className="text-sm">
              {importError && <span className="block text-danger">{importError}</span>}
              Fix the problems in your spreadsheet, save it as CSV again, and check it again.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
