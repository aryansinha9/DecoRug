import { describe, expect, it } from "vitest";
import { DEFAULT_HOURS, openState, parseOpeningHours } from "@/lib/hours";

const TZ = "Australia/Sydney";
// Sydney is UTC+11 in December.
const at = (local: string) => new Date(`${local}+11:00`);

describe("openState", () => {
  it("open during hours", () => {
    const s = openState(DEFAULT_HOURS, [], TZ, at("2026-12-01T10:00:00")); // Tuesday
    expect(s.isOpen).toBe(true);
    expect(s.summary).toBe("Open today until 5pm");
  });
  it("before opening", () => {
    expect(openState(DEFAULT_HOURS, [], TZ, at("2026-12-01T07:30:00")).summary).toBe("Opens today at 9am");
  });
  it("after closing points to tomorrow", () => {
    expect(openState(DEFAULT_HOURS, [], TZ, at("2026-12-01T18:00:00")).summary).toBe("Closed now · opens tomorrow at 9am");
  });
  it("respects public-holiday closures", () => {
    const s = openState(DEFAULT_HOURS, [{ date: "2026-12-25", closed: true, note: "Christmas Day" }], TZ, at("2026-12-25T10:00:00"));
    expect(s.isOpen).toBe(false);
    expect(s.todayNote).toBe("Christmas Day");
    expect(s.summary).toContain("tomorrow");
  });
  it("skips closed days when finding the next opening", () => {
    const hours = { ...DEFAULT_HOURS, sat: null, sun: null };
    expect(openState(hours, [], TZ, at("2026-12-04T18:00:00")).summary).toBe("Closed now · opens Monday at 9am"); // Friday evening
  });
  it("parses stored hours defensively", () => {
    const h = parseOpeningHours({ mon: null, tue: { open: "8:00", close: "17:00" } });
    expect(h.mon).toBeNull();
    expect(h.tue).toEqual(DEFAULT_HOURS.tue); // invalid time ignored
  });
});
