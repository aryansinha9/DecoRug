import type { EnquiryStatus, EnquiryType, LostReason } from "@prisma/client";

export const ENQUIRY_TYPE_LABELS: Record<EnquiryType, string> = {
  RUG_ENQUIRY: "Rug enquiry",
  DELIVERY_REQUEST: "Delivery request",
  SHORTLIST: "Shortlist",
  FLOORING_QUOTE: "Flooring quote",
  CARPET_QUOTE: "Carpet quote",
  FLOORING_CARPET_QUOTE: "Flooring & carpet quote",
  CONSULTATION: "Consultation request",
  GENERAL: "General enquiry",
};

/** How the thank-you page and emails describe the enquiry to the customer. */
export const ENQUIRY_TYPE_CUSTOMER: Record<EnquiryType, string> = {
  RUG_ENQUIRY: "rug enquiry",
  DELIVERY_REQUEST: "delivery request",
  SHORTLIST: "shortlist",
  FLOORING_QUOTE: "flooring enquiry",
  CARPET_QUOTE: "carpet enquiry",
  FLOORING_CARPET_QUOTE: "flooring and carpet enquiry",
  CONSULTATION: "consultation request",
  GENERAL: "message",
};

export const QUOTE_TYPES: EnquiryType[] = ["FLOORING_QUOTE", "CARPET_QUOTE", "FLOORING_CARPET_QUOTE", "CONSULTATION"];
export const SALES_TYPES: EnquiryType[] = ["RUG_ENQUIRY", "DELIVERY_REQUEST", "SHORTLIST", "GENERAL"];

export const STATUS_ORDER: EnquiryStatus[] = ["NEW", "CONTACTED", "QUOTED", "IN_PROGRESS", "WON", "LOST"];

export const STATUS_LABELS: Record<EnquiryStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUOTED: "Quoted",
  IN_PROGRESS: "In progress",
  WON: "Won",
  LOST: "Lost",
};

export const LOST_REASON_LABELS: Record<LostReason, string> = {
  PRICE: "Price",
  TIMING: "Timing",
  WENT_ELSEWHERE: "Went elsewhere",
  NO_RESPONSE: "No response",
  OTHER: "Other",
};

/** What happens next, shown on the thank-you page (§10). */
export function nextSteps(type: EnquiryType): string[] {
  switch (type) {
    case "DELIVERY_REQUEST":
      return [
        "We check stock, price, delivery cost and timing.",
        "We send you a quote or invoice with a payment link.",
        "Once paid, we book your delivery.",
      ];
    case "SHORTLIST":
      return [
        "We check availability of everything on your list.",
        "We can have them ready for when you visit.",
        "Questions? We'll call or email you.",
      ];
    case "FLOORING_QUOTE":
    case "CARPET_QUOTE":
    case "FLOORING_CARPET_QUOTE":
      return ["We review your details.", "We call you to talk it through.", "We measure and quote."];
    case "CONSULTATION":
      return ["We check the team's availability.", "We call you to confirm a time."];
    default:
      return ["We read your message.", "We get back to you by phone or email."];
  }
}
