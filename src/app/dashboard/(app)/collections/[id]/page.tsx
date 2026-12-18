import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, Check, MultiCheck, Text, TextArea } from "@/components/dashboard/form";
import { DeleteButton } from "@/components/dashboard/DeleteButton";
import { ImageUrlField } from "@/components/dashboard/media";
import { PageTitle } from "@/components/dashboard/ui";
import { deleteCollection, saveCollection } from "@/app/dashboard/actions/content";
import { requireUser } from "@/lib/auth/session";
import { COLOURS, LIFESTYLE, PILE_HEIGHTS, RUG_MATERIALS, RUG_ROOMS, RUG_SHAPES, RUG_STYLES, TONES } from "@/lib/constants";
import { db } from "@/lib/db";
import { sizeKeyLabel } from "@/lib/format";
import { SIZE_GROUPS } from "@/lib/sizing";

export const metadata: Metadata = { title: "Edit collection" };

export default async function CollectionEditor({ params, searchParams }: PageProps<"/dashboard/collections/[id]">) {
  await requireUser("content.edit");
  const { id } = await params;
  const c = id === "new" ? null : await db.collection.findUnique({ where: { id } });
  if (id !== "new" && !c) notFound();
  const f = (c?.filters ?? {}) as Record<string, string[] | boolean>;
  const list = (k: string) => (Array.isArray(f[k]) ? (f[k] as string[]) : []);
  // The store's size groups, plus any exact size an older collection was saved with.
  const sizeOptions = [
    ...SIZE_GROUPS.map((g) => ({ value: g.key, label: g.label })),
    ...list("size").filter((s) => !SIZE_GROUPS.some((g) => g.key === s)).map((s) => ({ value: s, label: sizeKeyLabel(s) })),
  ];

  return (
    <div className="max-w-3xl">
      <PageTitle title={c?.name ?? "New collection"} back={{ href: "/dashboard/collections", label: "Collections" }}>
        {c?.published && (
          <Link href={`/rugs/collections/${c.slug}`} target="_blank" className="btn">
            View ↗
          </Link>
        )}
      </PageTitle>
      {(await searchParams).saved && <p className="mb-4 text-sm text-success">✓ Saved</p>}
      <ActionForm action={saveCollection.bind(null, id)}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="name" label="Name" defaultValue={c?.name} required placeholder="Neutral rugs" />
          <Text name="slug" label="Web address" defaultValue={c?.slug} hint="/rugs/collections/…" />
        </div>
        <TextArea name="intro" label="Intro" defaultValue={c?.intro} rows={2} />
        <fieldset className="card space-y-4 p-4">
          <legend className="px-1 font-semibold">Which rugs belong (any match within a group)</legend>
          <MultiCheck name="filter_colour" label="Colour" options={COLOURS} defaultValue={list("colour")} />
          <MultiCheck name="filter_room" label="Room" options={RUG_ROOMS} defaultValue={list("room")} />
          <MultiCheck name="filter_style" label="Style" options={RUG_STYLES} defaultValue={list("style")} />
          <MultiCheck name="filter_size" label="Size" options={sizeOptions} defaultValue={list("size")} />
          <MultiCheck name="filter_material" label="Material" options={RUG_MATERIALS} defaultValue={list("material")} />
          <MultiCheck name="filter_shape" label="Shape" options={RUG_SHAPES} defaultValue={list("shape")} />
          <MultiCheck name="filter_pile" label="Pile" options={PILE_HEIGHTS} defaultValue={list("pile")} />
          <MultiCheck name="filter_tone" label="Light or dark" options={TONES} defaultValue={list("tone")} />
          <MultiCheck name="filter_pattern" label="Pattern" options={[{ value: "plain", label: "Plain" }, { value: "patterned", label: "Patterned" }]} defaultValue={list("pattern")} />
          <MultiCheck name="filter_lifestyle" label="Lifestyle (all must apply)" options={LIFESTYLE} defaultValue={list("lifestyle")} />
          <Check name="filter_natural" label="Natural look only" defaultChecked={f.natural === true} />
        </fieldset>
        <ImageUrlField name="imageUrl" label="Image" defaultValue={c?.imageUrl} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Text name="seoTitle" label="Search title" defaultValue={c?.seoTitle} placeholder="Neutral rugs in Sydney | Decorug Castle Hill" />
          <Text name="seoDescription" label="Search description" defaultValue={c?.seoDescription} />
          <Text name="sortOrder" label="Sort order" type="number" defaultValue={c?.sortOrder ?? 0} />
        </div>
        <Check name="showInMenu" label="Show in the Rugs menu" defaultChecked={c?.showInMenu ?? true} />
        <Check name="published" label="Published" defaultChecked={c?.published ?? true} />
      </ActionForm>
      {c && (
        <div className="mt-8">
          <DeleteButton action={deleteCollection.bind(null, c.id)} label="Delete collection" />
        </div>
      )}
    </div>
  );
}
