import type { ReleaseNote } from "@almash/kit/whatsnew"

// What staff see once after a release (newest by date). Add a note when a release changes what staff do; the id is unique.
export const STAFF_NOTES: ReleaseNote[] = [
  { release: "p2027-01-02-five-agents", date: "2027-01-02", summary: "Five agents with names, and one list of what we tell clients.",
    items: [
      "Everyone: our agents are Olivia (customer service), Felix (sales), Gordon (delivery and the Admin desk), Victoria (finance) and Skye (growth). The names are for us only.",
      "Sales: once Olivia is on, she takes the live chats of clients with a signed project. Felix keeps visitors, leads and proposals.",
      "Sales: Skye, once on, writes drafts for social posts and looks each week at where leads come from. A person posts.",
      "Everyone: what you tell a client, the agents may tell the next one from the day after. Answer in full.",
      "Admins: Agents has What we tell customers. The website says a new line only after you press Yes."
    ] },
  { release: "p2027-01-02-desks", date: "2027-01-02", summary: "New desks for Finance, Sales and Admin, and a second role for who needs one.",
    items: [
      "Finance, Admin: Invoices writes an invoice to anyone, without a project. Correct moves, splits or voids a payment that was put on the wrong invoice.",
      "Everyone: Expenses takes what you paid for work, with its receipt. Finance, Admin: approve it there, keep costs that repeat each month, and see money made and cost by project in Reports.",
      "Sales, Admin: a proposal shows what is still missing and how the client will see it. Discount codes, a pay link and a payment reminder are on your own projects.",
      "Sales: once an Admin switches it on, a new lead is offered to one person at a time. Press Claim while it is yours.",
      "Everyone: write to the client from the project page. Clients can send you files there, and Alerts has an evening and a weekly digest.",
      "Admin: View as shows an account as the client sees it, and you can change nothing in it. Team gives a person a second role. Marketing email writes one email to everybody who agreed to get them."
    ] },
  { release: "p2027-01-02-today", date: "2027-01-02", summary: "Today starts with what waits for you, and the hottest lead is first.",
    items: [
      "Everyone: Today opens with one sentence and one tile for each of your lists. A red tile has something late. Press a tile to open its list.",
      "Admin: Admin home opens with the decisions that wait for you.",
      "Sales, Admin: Leads shows the hottest open lead first, and the line under its score says why.",
      "Sales, Admin: each draft in Social comes with a caption, a format and the page to link. Check it, then approve it.",
      "Everyone: an alert or a to-do opens the page on the exact line, with that line marked."
    ] },
  { release: "p2027-01-02-inbox", date: "2027-01-02", summary: "One inbox for the chat, emails, forms and project messages.",
    items: [
      "Sales, Delivery, Admin: Inbox takes the place of Messages, on the site and in the phone app. One conversation a person, who waits comes first. Answer there, and the reply comes back to the same conversation.",
      "Sales: Take it in the inbox claims the lead. An address that looks like a client's is only suggested. Press Yes, link when you are sure.",
      "Sales, Admin: Leads has Set aside: newsletters, receipts and other emails that need no answer, each with the reason. Press This is a customer when one is there by mistake.",
      "Sales, Delivery, Admin: a project shows everything with its client. Admin: tap a name in Clients for the same list.",
      "Admin: a to-do names the staff pages that opened slowly yesterday, and a failed job stays in Self-healing until it ran well."
    ] },
  { release: "p2027-01-01-plain-words", date: "2027-01-01", summary: "Lead sources and sent emails read in plain words.",
    items: [
      "Sales, Admin: Lead origins and Reports name a source in words, for example the own page of a colleague. Lead origins says so when a page is not known.",
      "Admin: in the phone app, a sent email starts with its subject and says what kind it is and who sent it on.",
      "Everyone: a second press of a button counts when you changed something in between. A true double press still sends once."
    ] },
  { release: "p2027-01-01-held-emails", date: "2027-01-01", summary: "An email that waits for you is on your to-do list, and agents write less over you.",
    items: [
      "Sales, Admin: an email from somebody you already talk to opens a to-do on your own list. You have an hour, then the agent answers.",
      "Everyone: an agent stays silent about every enquiry and project of a person you wrote to in the last two hours. What you ask it to send still goes out.",
      "Sales: no agent follows up with a lead at night.",
      "Everyone: a chat message with two questions gets two answers. What is still open comes to you."
    ] },
  { release: "p2027-01-01-agents-learn", date: "2027-01-01", summary: "An email becomes a lead, leads are followed up, and agents learn from your answers.",
    items: [
      "Sales, Admin: an email to one of our desks becomes a lead. From somebody you already talk to, it is yours for an hour, then the agent answers.",
      "Sales: once the Sales agent is on, it writes again to a lead who does not answer, four messages in all. It stops when they answer or when you take the lead.",
      "Everyone: for two hours after you wrote to somebody, no agent writes to them.",
      "Admin: Agents shows what each agent learned from your team. Remove a rule that is wrong, on the site or in the phone app.",
      "Sales, Admin: the live chat on the site speaks first with a line about the page."
    ] },
  { release: "p2027-01-01-emails-and-leads", date: "2027-01-01", summary: "Ask or decline by email from a lead, and write to leads gone quiet in one press.",
    items: [
      "Sales, Admin: open a lead and press Ask for more details or Decline by email. The person answers on their request page, and you get an alert.",
      "Sales, Admin: Leads has Gone quiet: who never answered our last email. Look in the desk mailbox for an answer first, switch on who to write to, then send one short email.",
      "Sales, Admin: on an Unfinished form, press Send the link to finish.",
      "Sales, Admin: the alert for an enquiry nobody takes comes back after 30 minutes, 3 times at most. A hot enquiry, or your lead back on the site, is urgent.",
      "Sales, Delivery, Admin: the price of a change closes after 14 days, with one reminder. You get a to-do when it closes.",
      "Admins: the hours and days are in Settings."
    ] },
  { release: "p2027-01-01-street-map", date: "2027-01-01", summary: "Visitors has its street map in the phone app, and evenings count as today.",
    items: [
      "Sales, Admin: Visitors in the phone app shows the same street map as the website.",
      "Admin: KPIs and Reports count a week from Monday to Sunday midnight in Toronto. A lead of Sunday evening is no longer in the next week.",
      "Everyone: due days and launch days change at midnight in Toronto, not in the evening."
    ] },
  { release: "p2026-12-27-greetings-on", date: "2026-12-27", summary: "Holiday greetings are on.",
    items: [
      "Clients who agreed to marketing email get one greeting on the day of each holiday. It has words only, no code.",
      "Admins: stop or change them under Marketing email.",
      "Nothing goes out while our mailing address in Settings is empty."
    ] },
  { release: "p2026-12-26-closed", date: "2026-12-26", summary: "Closed work leaves nothing open, and you see only the buttons and to-dos you can use.",
    items: [
      "Everyone: a page shows a button only to the person who can press it. Delivery and Finance read enquiries, proposals and partners; the person in Sales who holds one, or an Admin, changes it.",
      "Sales: Today and Tasks leave out the to-dos of a colleague's lead.",
      "Sales, Admin: a lead marked lost or spam closes its proposal. A client who comes back asks for a fresh one, and you get an urgent to-do.",
      "Delivery, Admin: when a project closes or is cancelled, the changes that still waited are withdrawn and their to-dos close.",
      "Phone app: the live chat shows the services as cards, like the website."
    ] },
  { release: "p2026-12-26-one-rule", date: "2026-12-26", summary: "Move a milestone, email a lead from the app, and pick dates from a calendar.",
    items: [
      "Delivery, Admin: open a project and press Change or remove beside a milestone. Say why, and the client gets the new date at once. Sent the wrong link? Press Take it back.",
      "Sales: the phone app has the Email box on a lead, like the website.",
      "Phone app: a date opens a calendar, and a web address in a note or a message opens when you tap it.",
      "Phone app, Admin: the home page starts with what needs your decision and the money, like the website. Settings open by section, and the search finds one by its name.",
      "Admin, Sales: a visitor counts as on the site until the page closes, or 2 minutes after the last sign of life. The map and every list use that rule."
    ] },
  { release: "p2026-12-26-chat-cards", date: "2026-12-26", summary: "The live chat shows services as cards, and you see what a visitor liked.",
    items: [
      "A visitor who asks what we have gets cards with View, Ask about this, I like it and Not for me.",
      "Open the chat: Likes and Not for them stand beside it. Offer what they liked."
    ] },
  { release: "p2026-12-26-find-choice", date: "2026-12-26", summary: "Type to find a choice in every long drop-down list.",
    items: [
      "Open a list with more than a few choices and type part of the name. It works on the website and in the app, on a phone and on a computer."
    ] },
  { release: "p2026-12-26-price-check", date: "2026-12-26", summary: "A large price cut is checked before it goes out.",
    items: [
      "Sales and Delivery: more than 30 percent off a project, all lower prices together, needs an Admin.",
      "Sales: so does cutting a price the client already got, on a change or a sent proposal, by more than that.",
      "Admins: change the percent in Settings, under Proposals and billing."
      ] },
  { release: "p2026-12-26-stay", date: "2026-12-26", summary: "A page stays where you are, and forms keep your words.",
    items: [
      "Press Save low on a page and the page stays there. A form that is refused keeps what you typed.",
      "Speak instead of typing now stands inside the text box, so it never covers Send, Save or Publish.",
      "Phone app, Sales: a proposal starts with one line and one milestone. Press Add a line or Add a milestone for the next one.",
      "Phone app, Delivery: the weekly report shows the figures in use. Press Add a figure for the next one.",
      "Phone app: a message leaves its box once it is sent.",
      "Sales, Delivery: a chat or a project message with no answer opens one to-do and reminds you until somebody answers. It closes by itself."
      ] },
  { release: "p2026-12-26-lists", date: "2026-12-26", summary: "Find, filter and sort every list.",
    items: [
      "A list with 8 rows or more has a box to find a row, filters such as Status, and the order. The site remembers your order on every device.",
      "A long list opens with 50 rows. Press the line at the foot for the rest.",
      "Sales, Delivery and Admin: Today counts the late projects. Press the number to open them."
    ] },
  { release: "p2026-12-26-follow-up", date: "2026-12-26", summary: "See why a lead is hot now, and undo what an agent changed.",
    items: [
      "Sales: Why now on a lead says what makes the person likely to act today.",
      "Sales: a form a visitor started and did not send is now a lead, Unfinished form. Reach out once and offer to finish it with them.",
      "Admins: Agents lists what each agent changed, with Undo."
    ] },
  { release: "p2026-12-25-top-bar", date: "2026-12-25", summary: "One bar at the top of every page in the phone app.",
    items: [
      "Phone app: Alerts is at the top of every staff page. The three dots hold Tasks, Guide and Report a bug. Lists have their search at the top.",
      "Report a bug on the website: press Send and go on. The pictures are sent in the background, and a picture that did not go says why.",
      "Admin and Sales: the live map checks every few seconds who is on the site, also in the phone app."
    ] },
  { release: "p2026-12-26-sign-docs", date: "2026-12-26", summary: "Send any PDF to be signed, and get it back with its certificate.",
    items: [
      "Everyone: open Documents to sign, add a PDF and up to 10 people. Type a name to find a client, a lead or a referral partner. The page finds the places to fill in and to sign.",
      "Each person gets an email with a private link and signs on a phone or a computer. Send a reminder from its page, once a day at most. When all have signed, everyone gets the signed PDF with its certificate.",
      "Write what your desk does next: it becomes a to-do once the last person has signed.",
      "A statement of work is still signed with its proposal."
    ] },
  { release: "p2026-12-26-greetings", date: "2026-12-26", summary: "A greeting by email to each client on a holiday.",
    items: [
      "Admins: open Marketing email to read the words for each of 25 holidays, change them or leave a holiday out.",
      "It is off. Fill in the mailing address in Settings, then switch it on. Only clients who agreed to marketing email get it."
    ] },
  { release: "p2026-12-25-owed", date: "2026-12-25", summary: "Change a sent proposal, and lower a price.",
    items: [
      "Sales: change a proposal that is with the client and press Save the new version. The link stays, and the old total can no longer be accepted.",
      "Changes to the scope: a minus lowers the price. What the client already paid above it becomes one to-do for Finance.",
      "Finance: a refund now says if it is for the lower price or for something else.",
      "Tell the client by email can be switched off for a proposal, a price or an extra invoice. The page says it was not emailed, with Email it now.",
      "Clients see every open amount in one list, Still to pay, with a pay button for each."
    ] },
  { release: "p2026-12-25-start", date: "2026-12-25", summary: "A proposal nobody signed is chased before the work must start.",
    items: [
      "Sales and Admin: when a proposal is not signed near the day the work must start, the client gets a reminder and you get a To do.",
      "The alert comes back until you close the To do or the client signs. The proposal page shows the day."
    ] },
  { release: "p2026-12-25-todos", date: "2026-12-25", summary: "One To do for each person, and To dos that close by themselves.",
    items: [
      "Two reasons to contact the same person now make one To do. The other reason shows after \"Also:\". Do them all in one contact.",
      "Work an agent handed back closes by itself once somebody answered the person.",
      "A To do goes to the role that can do it. An Admin only gets what no other role may do.",
      "You get an alert when an Admin says yes or no to a refund you asked for.",
      "Admins: a bug report opens again if the fault comes back after the fix."
    ] },
  { release: "p2026-12-25-uploads", date: "2026-12-25", summary: "Pictures are sent while you carry on.",
    items: [
      "Phone app, Bug reports: choose up to 6 pictures at once and write while they are sent. The report goes when they have arrived.",
      "My page: the photo is saved by itself once you choose it. You can go to another page meanwhile.",
      "A picture that did not go says why at the bottom of the screen, with Retry and Remove."
    ] },
  { release: "p2026-12-25-map", date: "2026-12-25", summary: "A live map of visitors, and alerts that go away once opened.",
    items: [
      "Admin and Sales: Visitors opens on a real map. It shows who is on the site now, today and in the last 7 days, with leads and projects.",
      "Open an alert, or the page it is about, and it counts as read on your phone and your computer.",
      "When a colleague opens a live chat, its alerts go away for everybody. They come back when the visitor writes again."
    ] },
  { release: "p2026-12-25-widget-pick", date: "2026-12-25", summary: "Your widget shows the part of your work you pick.",
    items: [
      "On an iPhone hold the widget, press Edit Widget, and pick Waiting replies, Tasks, Money or Milestones, whichever your role has. A label in the corner counts what is late."
    ] },
  { release: "p2026-12-25-widget", date: "2026-12-25", summary: "The phone app shows your day on the Home Screen.",
    items: [
      "Add the TokenRocket widget: it counts what waits for your role. A long press on the app's icon opens your main pages.",
      "Clients on an iPhone see their payment on the Lock Screen while it confirms, without the amount or the coin."
    ] },
  { release: "p2026-12-25-refresh", date: "2026-12-25", summary: "The page stays put while you work.",
    items: [
      "After an update a line with a Refresh button shows. The page no longer reloads by itself."
    ] },
  { release: "p2026-12-25-agents", date: "2026-12-25", summary: "Each staff role has an agent you can ask for work.",
    items: [
      "Agents: ask the agent of your role to do something and see what came of it. No agent is on until an Admin switches it on, and an agent never moves money or sends a proposal."
    ] },
  { release: "p2026-12-26", date: "2026-12-26", summary: "The phone app takes your words by voice.",
    items: [
      "In the phone app, press Speak instead of typing under a long box, or Fill by voice on a long form, and read the words before you save. It comes with the next app update.",
      "Clients can open their projects with no signal, once they opened them before. Money, documents and messages stay off the phone, and staff pages need a signal."
    ] },
  { release: "p2026-12-25", date: "2026-12-25", summary: "Extra money has a place, and the guide and the academy cover the new pages.",
    items: [
      "Payments (Admin, Finance): money a client sent beyond an invoice is listed. Credit it to another invoice, or record the transfer that sent it back.",
      "Referral rewards leave out tax and follow refunds.",
      "A client gets reminders for an unpaid deposit once the statement of work is signed.",
      "Leads: a won, lost or spam lead says Closed, and an Admin can open it again. Merging a lead a colleague holds needs them or an Admin.",
      "The guide has a chapter on playbooks and planning tools, and the academy has nine new lessons. Sections you passed stay passed.",
      "Admin home lists what is still to set up."
    ] },
  { release: "p2026-12-24", date: "2026-12-24", summary: "The menu is grouped, and Today shows what needs you first.",
    items: [
      "Pages are in groups. On a phone your four daily pages are at the bottom and Menu opens the rest.",
      "Press Ctrl+K or Search to jump to a page, a lead, a client, a project or an invoice.",
      "Results reports: the delivery lead sends each client the week's figures, each with its source.",
      "Case studies: write one from a delivered project, send it to the client, and an Admin publishes it.",
      "My page (Sales): publish a page about you. Enquiries from it are your leads.",
      "A lead shows the plan the visitor made with our free tools.",
      "Settings are in sections with a search and one Save for each section."
    ] },
  { release: "p2026-12-19", date: "2026-12-19", summary: "The chat answers a payment or legal question at once.",
    items: [
      "A chat question about an invoice, a payment, a contract or a legal matter gets a fixed answer at once, and a person still replies.",
      "A form that takes an email warns when it is an Apple Hide My Email address, which may not get our messages."
    ] },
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
