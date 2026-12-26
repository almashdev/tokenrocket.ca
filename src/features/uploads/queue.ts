"use client"

import { createUploads, formSender } from "@almash/kit/uploads"
import { BUG_REPORT, BUG_SHOT, bugReportFinisher, bugShotSender } from "@almash/kit/bug-report/queue"

// Files a staff member sends from the portal, behind them (kit uploads, REQ-112). Every Sign out goes through SignOutForm, which
// empties it. Groups hold ids only.
export const staffUploads = createUploads({ name: "tokenrocket-staff", senders: { pagePhoto: formSender("/api/staff/page-photo"), [BUG_SHOT]: bugShotSender() }, finishers: { [BUG_REPORT]: bugReportFinisher() }, words: { choose: "Choose a photo" } })
