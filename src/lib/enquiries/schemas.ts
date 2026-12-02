import { z } from "zod";

/**
 * Form validation. Rules from §10: only name, a phone or email, and (for
 * quotes) suburb are required. Everything else accepts "I don't know".
 */

const trimmed = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Please keep this under ${max} characters.`)
    .transform((v) => v || undefined)
    .optional();

const phone = z
  .string()
  .trim()
  .max(30)
  .refine((v) => v === "" || v.replace(/\D/g, "").length >= 8, "Please enter a valid phone number.")
  .transform((v) => v || undefined)
  .optional();

const email = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || z.email().safeParse(v).success, "Please enter a valid email address.")
  .transform((v) => (v ? v.toLowerCase() : undefined))
  .optional();

export const contactSchema = z
  .object({
    name: z.string().trim().min(1, "Please tell us your name.").max(120),
    email,
    phone,
    suburb: trimmed(80),
    postcode: z
      .string()
      .trim()
      .refine((v) => v === "" || /^\d{4}$/.test(v), "Postcodes have 4 digits.")
      .transform((v) => v || undefined)
      .optional(),
    preferredContact: z.enum(["phone", "email", "either"]).optional().catch(undefined),
    message: trimmed(3000),
  })
  .refine((v) => v.email || v.phone, { message: "Please give us a phone number or email.", path: ["phone"] });

export type ContactInput = z.infer<typeof contactSchema>;

export const itemSchema = z.object({
  productId: z.string().min(1).max(40),
  variantId: z.string().max(40).optional().nullable(),
  quantity: z.coerce.number().int().min(1).max(20).default(1),
});

export const itemsSchema = z.array(itemSchema).max(30);

export const deliverySchema = z.object({
  address: z.string().trim().min(3, "Please enter the delivery address.").max(200),
  suburb: z.string().trim().min(2, "Please enter the suburb.").max(80),
  postcode: z.string().trim().regex(/^\d{4}$/, "Postcodes have 4 digits."),
  accessNotes: trimmed(500),
});

export const QUOTE_INTEREST = ["flooring", "carpet", "both"] as const;

export const quoteSchema = z.object({
  interest: z.enum(QUOTE_INTEREST, { message: "Please choose flooring, carpet or both." }),
  propertyType: z.enum(["home", "commercial", "not-sure"]).optional().catch(undefined),
  buildType: z.enum(["new-build", "existing", "not-sure"]).optional().catch(undefined),
  projectType: z.enum(["renovation", "replacement", "not-sure"]).optional().catch(undefined),
  rooms: z.array(z.string().max(40)).max(20).default([]),
  area: trimmed(60),
  measurements: trimmed(2000),
  notes: trimmed(2000),
  productType: trimmed(80),
  products: trimmed(500),
  colourStyle: trimmed(300),
  budget: z.enum(["under-5k", "5-10k", "10-20k", "20k-plus", "not-sure"]).optional().catch(undefined),
  timing: z.enum(["asap", "1-3-months", "3-plus-months", "researching"]).optional().catch(undefined),
  installation: z.enum(["yes", "no", "not-sure"]).optional().catch(undefined),
});

export type QuoteInput = z.infer<typeof quoteSchema>;

export const QUOTE_LABELS = {
  propertyType: { home: "Home", commercial: "Commercial", "not-sure": "Not sure" },
  buildType: { "new-build": "New build", existing: "Existing home", "not-sure": "Not sure" },
  projectType: { renovation: "Renovation", replacement: "Replacement", "not-sure": "Not sure" },
  budget: {
    "under-5k": "Under $5,000",
    "5-10k": "$5,000–$10,000",
    "10-20k": "$10,000–$20,000",
    "20k-plus": "$20,000+",
    "not-sure": "Not sure",
  },
  timing: { asap: "ASAP", "1-3-months": "1–3 months", "3-plus-months": "3+ months", researching: "Just researching" },
  installation: { yes: "Yes", no: "No", "not-sure": "Not sure" },
} as const;

export const QUOTE_ROOMS = [
  { value: "living", label: "Living" },
  { value: "kitchen", label: "Kitchen" },
  { value: "dining", label: "Dining" },
  { value: "bedrooms", label: "Bedrooms" },
  { value: "hallways", label: "Hallways" },
  { value: "stairs", label: "Stairs" },
  { value: "bathroom-laundry", label: "Bathroom or laundry" },
  { value: "whole-house", label: "Whole house" },
  { value: "other", label: "Other" },
];

export type FieldErrors = Record<string, string>;

export function zodErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
