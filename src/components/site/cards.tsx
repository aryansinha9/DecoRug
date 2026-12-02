import Link from "next/link";
import { COLOURS, RUG_STYLES, labelFor, PRICE_BANDS, PRICE_BAND_DESCRIPTIONS } from "@/lib/constants";
import type { RugSummary } from "@/lib/catalogue/types";
import type { SurfaceSummary } from "@/lib/catalogue/surfaces";
import { formatPrice } from "@/lib/format";
import type { PriceDisplay } from "@/lib/settings";
import { CompareToggle, SaveButton } from "./client-bits";
import { Img, PriceSummary, StockBadge } from "./ui";

export function rugStyleLine(r: Pick<RugSummary, "styles" | "colours">) {
  return [labelFor(RUG_STYLES, r.styles[0]), labelFor(COLOURS, r.colours[0])].filter(Boolean).join(" · ");
}

export function RugCard({
  rug,
  priceDisplay,
  highlight,
  showCompare = true,
  priority = false,
}: {
  rug: RugSummary;
  priceDisplay: PriceDisplay;
  highlight?: string;
  showCompare?: boolean;
  priority?: boolean;
}) {
  const [first, second] = rug.images;
  const prices = new Set(rug.variants.map((v) => v.priceCents).filter((p) => p != null));
  return (
    <article className="group relative flex flex-col">
      <Link href={`/rugs/${rug.slug}`} className="relative block no-underline">
        <Img src={first?.url} alt={first?.alt ?? rug.name} priority={priority} />
        {second && (
          <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden>
            <Img src={second.url} alt="" />
          </div>
        )}
      </Link>
      <div className="mt-2 flex flex-1 flex-col gap-1">
        <h3>
          <Link href={`/rugs/${rug.slug}`} className="no-underline hover:underline">
            {rug.name}
          </Link>
        </h3>
        <p className="text-sm muted">{rugStyleLine(rug)}</p>
        <p className="text-xs muted">{rug.variants.map((v) => v.label.replace(" cm", "")).join(" · ")}</p>
        {highlight && <p className="text-xs">{highlight}</p>}
        <PriceSummary minPriceCents={rug.minPriceCents} display={priceDisplay} hasMultiple={prices.size > 1} />
        <div>
          <StockBadge status={rug.status} />
        </div>
        <div className="mt-auto flex items-center justify-between pt-2">
          <SaveButton productId={rug.id} category="RUG" className="btn btn-sm" compact />
          {showCompare && <CompareToggle id={rug.id} />}
        </div>
      </div>
    </article>
  );
}

export function SurfaceCard({ product }: { product: SurfaceSummary }) {
  return (
    <article className="flex flex-col">
      <Link href={product.href} className="block no-underline">
        <Img src={product.image?.url} alt={product.image?.alt ?? product.name} />
      </Link>
      <div className="mt-2 flex flex-1 flex-col gap-1">
        <h3>
          <Link href={product.href} className="no-underline hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="text-sm muted">{[product.brand, product.colourName, product.type?.name].filter(Boolean).join(" · ")}</p>
        {product.feelsLike && <p className="text-xs">Feels: {product.feelsLike}</p>}
        {product.bestFor && <p className="text-xs">Best for: {product.bestFor}</p>}
        <p className="text-xs muted">
          {product.priceFromCents
            ? `${formatPrice(product.priceFromCents, { from: true })}${product.priceUnit ? ` per ${product.priceUnit}` : ""}`
            : product.priceBand
              ? `${labelFor(PRICE_BANDS, product.priceBand)} · ${PRICE_BAND_DESCRIPTIONS[product.priceBand]}`
              : null}
        </p>
        <div className="mt-auto pt-2">
          <SaveButton productId={product.id} category={product.category} className="btn btn-sm" compact />
        </div>
      </div>
    </article>
  );
}

export function CardGrid({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 }) {
  return (
    <div className={`grid grid-cols-2 gap-x-4 gap-y-8 ${cols === 4 ? "md:grid-cols-3 lg:grid-cols-4" : "md:grid-cols-3"}`}>{children}</div>
  );
}
