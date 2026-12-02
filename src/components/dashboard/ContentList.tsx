import Link from "next/link";
import { Empty, PageTitle } from "./ui";

/** Simple list page used by every content type. */
export function ContentList({
  title,
  basePath,
  newLabel,
  rows,
  columns,
  back,
}: {
  title: string;
  basePath: string;
  newLabel: string;
  rows: { id: string; cells: React.ReactNode[] }[];
  columns: string[];
  back?: { href: string; label: string };
}) {
  return (
    <div className="max-w-5xl">
      <PageTitle title={title} back={back ?? { href: "/dashboard/content", label: "Content" }}>
        <Link href={`${basePath}/new`} className="btn-primary">
          {newLabel}
        </Link>
      </PageTitle>
      {rows.length === 0 ? (
        <Empty>Nothing here yet.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  {r.cells.map((c, i) => (
                    <td key={i}>{i === 0 ? <Link href={`${basePath}/${r.id}`}>{c}</Link> : c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
