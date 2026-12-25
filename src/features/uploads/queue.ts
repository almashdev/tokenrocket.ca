"use client"

import { createUploads, formSender } from "@almash/kit/uploads"

// Files a staff member sends from the portal, behind them (kit uploads, REQ-112). Every Sign out goes through SignOutForm, which
// empties it. Groups hold ids only.
export const staffUploads = createUploads({ name: "tokenrocket-staff", senders: { pagePhoto: formSender("/api/staff/page-photo") }, words: { choose: "Choose a photo" } })
