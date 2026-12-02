import Link from "next/link";
import { telHref } from "@/lib/format";
import { getNavData } from "@/lib/nav";
import { getSettings } from "@/lib/settings";
import { ShortlistCount, TrackedLink } from "./client-bits";

type NavLink = { href: string; label: string };

function Dropdown({ label, href, links }: { label: string; href: string; links: NavLink[] }) {
  return (
    <li className="group relative">
      <Link href={href} className="inline-flex min-h-11 items-center px-2 text-sm font-medium no-underline">
        {label}
      </Link>
      {/* Opens on hover and keyboard focus; the parent link always works on its own. */}
      <div className="invisible absolute left-0 top-full z-50 min-w-60 border border-border bg-background p-3 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
        <ul className="space-y-1">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="block py-1 text-sm no-underline hover:underline">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </li>
  );
}

export async function Header() {
  const [settings, nav] = await Promise.all([getSettings(), getNavData()]);

  const rugLinks: NavLink[] = [
    { href: "/rugs", label: "All rugs" },
    ...nav.collections.map((c) => ({ href: `/rugs/collections/${c.slug}`, label: c.name })),
    { href: "/rugs/finder", label: "Rug Finder" },
    { href: "/guides/rug-sizing-guide", label: "Sizing and buying guide" },
  ];
  const flooringLinks: NavLink[] = [
    { href: "/flooring", label: "Flooring overview" },
    ...nav.flooringTypes.map((t) => ({ href: `/flooring/${t.slug}`, label: t.name })),
    { href: "/guides?section=flooring", label: "Flooring guides" },
  ];
  const carpetLinks: NavLink[] = [
    { href: "/carpet", label: "Carpet overview" },
    ...nav.carpetTypes.map((t) => ({ href: `/carpet/${t.slug}`, label: t.name })),
    { href: "/guides?section=carpet", label: "Carpet guides" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <div className="container-page flex min-h-16 items-center justify-between gap-3">
        <Link href="/" className="text-sm font-bold tracking-wide no-underline sm:text-base">
          DECORUG CASTLE HILL
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-1">
            <Dropdown label="Rugs" href="/rugs" links={rugLinks} />
            <Dropdown label="Flooring" href="/flooring" links={flooringLinks} />
            <Dropdown label="Carpet" href="/carpet" links={carpetLinks} />
            <li>
              <Link href="/visit" className="inline-flex min-h-11 items-center px-2 text-sm font-medium no-underline">
                Visit Us
              </Link>
            </li>
          </ul>
        </nav>

        <div className="flex items-center gap-1">
          {settings.phone && (
            <TrackedLink event="phone_tap" label="header" href={telHref(settings.phone)} className="hidden min-h-11 items-center px-2 text-sm no-underline lg:inline-flex">
              {settings.phone}
            </TrackedLink>
          )}
          <Link href="/search" className="inline-flex min-h-11 items-center px-2 text-sm no-underline" aria-label="Search">
            <span aria-hidden>⌕</span>
            <span className="sr-only">Search</span>
          </Link>
          <ShortlistCount />
          <Link href="/quote" className="btn-primary hidden md:inline-flex">
            Get a Quote
          </Link>

          {/* Mobile menu: works without JavaScript */}
          <details className="relative md:hidden">
            <summary className="inline-flex min-h-11 cursor-pointer list-none items-center px-2 text-sm font-medium">Menu</summary>
            <div className="fixed inset-x-0 top-16 bottom-0 z-50 overflow-y-auto bg-background p-4">
              {[
                { title: "Rugs", links: rugLinks },
                { title: "Flooring", links: flooringLinks },
                { title: "Carpet", links: carpetLinks },
              ].map((g) => (
                <div key={g.title} className="mb-5">
                  <p className="mb-1 text-xs font-semibold uppercase tracking-wide muted">{g.title}</p>
                  <ul>
                    {g.links.map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} className="block py-2 no-underline">
                          {l.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              <ul className="space-y-1 border-t border-border pt-4">
                <li><Link href="/visit" className="block py-2 no-underline">Visit Us</Link></li>
                <li><Link href="/quote" className="block py-2 no-underline">Get a Quote</Link></li>
                <li><Link href="/guides" className="block py-2 no-underline">Guides</Link></li>
                <li><Link href="/faqs" className="block py-2 no-underline">FAQs</Link></li>
                <li><Link href="/contact" className="block py-2 no-underline">Contact</Link></li>
              </ul>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
