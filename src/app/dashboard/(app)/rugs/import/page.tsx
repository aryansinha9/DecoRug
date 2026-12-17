import type { Metadata } from "next";
import { RugImport, TemplateDownload } from "@/components/dashboard/RugImport";
import { PageTitle } from "@/components/dashboard/ui";
import { requireUser } from "@/lib/auth/session";
import { MAX_IMPORT_ROWS, RUG_IMPORT_COLUMNS } from "@/lib/catalogue/rugImport";

export const metadata: Metadata = { title: "Import rugs from a spreadsheet" };

export default async function RugImportPage() {
  await requireUser("products.edit");
  return (
    <div className="max-w-5xl space-y-8">
      <PageTitle title="Import rugs from a spreadsheet" back={{ href: "/dashboard/rugs", label: "Rug inventory" }} />

      <section className="card space-y-3 p-4">
        <h2 className="text-lg">How it works</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>
            Download the template and fill it in: <strong>one row per size</strong>. Rows with the same rug name become one rug, or
            leave the name blank to continue the rug in the row above.
          </li>
          <li>
            Save it as <strong>CSV</strong>: in Excel, File → Save As → CSV UTF-8; in Google Sheets, File → Download → CSV; in Numbers,
            File → Export To → CSV.
          </li>
          <li>Upload it below and check the results. Nothing is saved until you confirm.</li>
          <li>
            Rugs are created as <strong>drafts</strong>. Add photos and advice to each one, then publish it.
          </li>
        </ol>
        <p className="text-sm muted">
          Rugs whose name is already in the dashboard are skipped, so you can keep adding rows to the same file and upload it again.
          Up to {MAX_IMPORT_ROWS} rows per file.
        </p>
        <TemplateDownload />
      </section>

      <RugImport />

      <section className="space-y-2">
        <h2 className="text-lg">Columns</h2>
        <p className="text-sm muted">
          Only the starred columns are required. Headings must match (capitals don&apos;t matter). For list columns, use the words below,
          separated by semicolons, e.g. <span className="font-mono">Beige; Cream</span>.
        </p>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Column</th>
                <th>Applies to</th>
                <th>What to put</th>
              </tr>
            </thead>
            <tbody>
              {RUG_IMPORT_COLUMNS.map((c) => (
                <tr key={c.key}>
                  <td className="whitespace-nowrap font-medium">
                    {c.header}
                    {c.required && <span className="text-danger"> *</span>}
                  </td>
                  <td className="text-sm muted">{c.level === "rug" ? "The rug" : "Each size"}</td>
                  <td className="text-sm">
                    {c.help}
                    {c.options && <div className="mt-1 text-xs muted">{c.options.map((o) => o.label).join(" · ")}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
