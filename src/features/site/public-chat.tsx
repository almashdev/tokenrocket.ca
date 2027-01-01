"use client"
import { usePathname } from "next/navigation"
import { ChatWidget } from "@almash/kit/chat/widget"
import { chatLines } from "./chat-lines"

/** The live chat of the public pages: it knows the page it is on, and says a line about it. */
export function PublicChat() {
  return <ChatWidget brand="TokenRocket" emailOnly page={usePathname() ?? "/"} nudges={chatLines} />
}
