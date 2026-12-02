import { openState } from "@/lib/hours";
import { getSettings } from "@/lib/settings";
import { TrackedLink } from "./client-bits";

/** "See it in person at Castle Hill: open today until 5pm" (§6). */
export async function VisitPrompt({ lead = "See it in person at Castle Hill" }: { lead?: string }) {
  const s = await getSettings();
  const state = openState(s.openingHours, s.specialHours, s.timezone);
  return (
    <p className="text-sm">
      {lead}: <strong>{state.summary.charAt(0).toLowerCase() + state.summary.slice(1)}</strong>.{" "}
      <TrackedLink event="directions_click" label="visit-prompt" href={s.directionsUrl} target="_blank" rel="noopener">
        Directions
      </TrackedLink>
    </p>
  );
}
