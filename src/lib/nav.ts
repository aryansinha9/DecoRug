import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";

export const getNavData = cache(async () => {
  const [collections, types, pages] = await Promise.all([
    db.collection.findMany({
      where: { published: true, showInMenu: true },
      orderBy: { sortOrder: "asc" },
      select: { slug: true, name: true },
    }),
    db.productType.findMany({
      where: { published: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, category: true },
    }),
    db.page.findMany({ where: { published: true }, orderBy: { title: "asc" }, select: { slug: true, title: true } }),
  ]);
  return {
    collections,
    flooringTypes: types.filter((t) => t.category === "FLOORING"),
    carpetTypes: types.filter((t) => t.category === "CARPET"),
    pages,
  };
});
