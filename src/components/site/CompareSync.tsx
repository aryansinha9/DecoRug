"use client";

import { useEffect } from "react";
import { compareStore } from "@/lib/client/compare";

/** Keep the compare tray in step with a shared /rugs/compare?ids= link. */
export function CompareSync({ ids }: { ids: string[] }) {
  const key = ids.join(",");
  useEffect(() => {
    if (key) compareStore.write(key.split(","));
  }, [key]);
  return null;
}
