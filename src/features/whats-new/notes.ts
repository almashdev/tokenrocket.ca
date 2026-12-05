import type { ReleaseNote } from "@almash/kit/whatsnew"

// What staff see once after a release (newest by date). Add a note when a release changes what staff do; the id is unique.
export const STAFF_NOTES: ReleaseNote[] = [
  { release: "p2026-12-05", date: "2026-12-05", summary: "The staff portal has new desks and a faster way around.",
    items: [
      "Press / or Ctrl+K to search any page, from the site or the portal.",
      "Unanswered, Live now and Reports show who is waiting, who is on the site and how the week went.",
      "Referrals and Reviews: partners and clients who recommend us, and ratings from delivered projects.",
      "Live chat has its own inbox for Admin and Sales.",
      "Report a bug is at the foot of every page; your reports are under Bug reports.",
      "Admins also get Company documents, a library of PDFs with versions.",
    ] },
]
