"use client"

import { Inbox as KitInbox } from "@almash/kit/inbox/Inbox"
import { History as KitHistory } from "@almash/kit/inbox/History"
import "@almash/kit/inbox/inbox.css"
import "./words"

// The kit's inbox and history with this site's words.
export const Inbox = () => <KitInbox subject="Your message to TokenRocket" />
export const History = ({ person }: { person: string }) => <KitHistory person={person} />
