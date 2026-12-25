"use server"

import { doorAction } from "../staff-session"

// The pop-up marks a release as seen when the person closes it. The database checks the name; a refusal changes nothing.
export async function markReleaseSeen(release: string): Promise<void> {
  await doorAction("staff_do", "release_seen_mark", { release })
}
// All notes of one pop-up in one call: a second call could be lost when the person opens another page at once.
export async function markReleasesSeen(releases: string[]): Promise<void> {
  for (const r of releases.slice(0, 50)) await markReleaseSeen(r)
}
