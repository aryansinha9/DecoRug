import Link from "next/link";
import { telHref } from "@/lib/format";
import { formatDayHours, WEEKDAY_LABELS, WEEKDAYS } from "@/lib/hours";
import { getNavData } from "@/lib/nav";
import { getSettings } from "@/lib/settings";
import { TrackedLink } from "./client-bits";

export async function Footer() {
  const [s, nav] = await Promise.all([getSettings(), getNavData()]);
  return (
    <footer className="mt-12 border-t border-border bg-surface pb-24 pt-10 md:pb-10">
      <div className="container-page grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-semibold">{s.storeName}</p>
          <address className="mt-2 text-sm not-italic">
            {s.fullAddress}
            <br />
            <TrackedLink event="directions_click" label="footer" href={s.directionsUrl} target="_blank" rel="noopener">
              Get directions
            </TrackedLink>
          </address>
          <p className="mt-2 text-sm">
            {s.phone && (
              <TrackedLink event="phone_tap" label="footer" href={telHref(s.phone)}>
                {s.phone}
              </TrackedLink>
            )}
            <br />
            {s.email && (
              <TrackedLink event="email_click" label="footer" href={`mailto:${s.email}`}>
                {s.email}
              </TrackedLink>
            )}
          </p>
          {s.whyVisitLine && <p className="mt-3 text-sm muted">{s.whyVisitLine}</p>}
        </div>

        <div>
          <p className="font-semibold">Opening hours</p>
          <table className="mt-2 text-sm">
            <tbody>
              {WEEKDAYS.map((d) => (
                <tr key={d}>
                  <th scope="row" className="pr-4 text-left font-normal">
                    {WEEKDAY_LABELS[d]}
                  </th>
                  <td>{formatDayHours(s.openingHours[d])}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {s.holidayNote && <p className="mt-2 text-xs muted">{s.holidayNote}</p>}
        </div>

        <nav aria-label="Footer">
          <p className="font-semibold">Explore</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/rugs">Rugs</Link></li>
            <li><Link href="/rugs/finder">Rug Finder</Link></li>
            <li><Link href="/flooring">Flooring</Link></li>
            <li><Link href="/carpet">Carpet</Link></li>
            <li><Link href="/visit">Visit Us</Link></li>
            <li><Link href="/quote">Get a Quote</Link></li>
          </ul>
        </nav>

        <nav aria-label="Help and policies">
          <p className="font-semibold">Help</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/guides">Guides</Link></li>
            <li><Link href="/faqs">FAQs</Link></li>
            <li><Link href="/gallery">Project gallery</Link></li>
            <li><Link href="/contact">Contact</Link></li>
            {nav.pages.map((p) => (
              <li key={p.slug}>
                <Link href={`/policies/${p.slug}`}>{p.title}</Link>
              </li>
            ))}
          </ul>
          {Object.entries(s.socials).filter(([, url]) => url).length > 0 && (
            <ul className="mt-3 flex gap-3 text-sm">
              {Object.entries(s.socials)
                .filter(([, url]) => url)
                .map(([name, url]) => (
                  <li key={name}>
                    <a href={url} target="_blank" rel="noopener" className="capitalize">
                      {name}
                    </a>
                  </li>
                ))}
            </ul>
          )}
        </nav>
      </div>
      <p className="container-page mt-8 text-xs muted">© {new Date().getFullYear()} {s.storeName}</p>
    </footer>
  );
}
