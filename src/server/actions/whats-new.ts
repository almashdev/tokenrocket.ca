"use server"

import { doorAction } from "../staff-session"

// The pop-up marks a release as seen the moment it opens. The database checks the name; a refusal changes nothing.
export async function markReleaseSeen(release: string): Promise<void> {
  await doorAction("staff_do", "release_seen_mark", { release })
}
