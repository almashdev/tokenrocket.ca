---
title: TokenRocket admin guide
blurb: Settings, search pages, emails, the team and site health.
audience: admin
sort: 2
---
## Getting started {#getting-started}
> kind: start
> blurb: The Admin pages beside the staff menu.

As an Admin you see every staff page and the Admin pages in the same menu. Everything in the staff guide applies to you too.

| Admin page | What it is for |
| --- | --- |
| **Settings** | Wording, limits and switches, without a deploy |
| **SEO** | Search Console, top searches, index coverage, IndexNow |
| **Search pages** | The chains we deliver on, our prices and the chain figures |
| **Redirects** | Old addresses sent to new ones |
| **Alert rules** | Which events alert which staff |
| **Results stats** | The home page numbers, each with its source |
| **Emails** | The outbox |
| **Team** | Who is on staff and their role |
| **Audit** | Every sensitive change, by person |
| **Site health** | Schema, emails, browser errors and problem reports |
| **Academy setup** | Pass mark, the gate, lessons and progress |
| **Investor deck** | The deck and the investor updates |

## Change a setting {#settings}
1. Open **Settings**. Change a value and press **Save** on its row.
2. The change is in the **Audit** log with the old and the new value.

## Search pages {#search-pages}
> blurb: Nothing is indexed until real data exists.

1. Open **Search pages**. The Quality gate box says how many pages are indexable and why the others are not.
2. Under Chains, switch on a chain we deliver on.
3. Enter our price for each service and press **Save price**.
4. Chain figures come from the chain data feed. To correct one, enter it with its source and press **Save figure**.

> Important: a page is indexed only when its chain is switched on, its figures are under 48 hours old, our price is entered and it has enough facts of its own. Never enter a figure without a source.

## Results stats {#stats}
1. Open **Results stats**. Each number has a source line.
2. Enter the number and its source and press **Save**. A number with no source stays hidden on the site.

## Search Console and redirects {#seo}
1. Open **SEO** and press **Connect Search Console** with the Google account that owns the property.
2. **Sync on the next tick** pulls fresh numbers. **Disconnect** removes the link.
3. Open **Redirects**, fill the form and press **Save redirect**. **Remove** deletes one.

## Show a lead's phone to a salesperson {#phone}
> blurb: One lead, one person, audited.

Sales see a lead's contact in full only on a lead they hold. When they press **Ask an Admin to show the number**, you get a to-do.

1. Open the lead. Under Who sees the phone, each Sales person has a button that says Show the phone to and their name.
2. Press it for that person. They get an alert and their ask is done.
3. Press **Hide it again** to take it back. When the lead goes to someone else, the view is hidden by itself.

## Site health {#health}
1. Open **Site health**. The schema line must show the same number for the site and the database.
2. Emails failed and Emails queued say whether the outbox is moving.
3. Browser errors and Problem reports list what people met. Press **Done** when one is handled.

## If something goes wrong {#problems}
> kind: reference

| Problem | What to do |
| --- | --- |
| No search pages are indexable | Expected on a new database. Switch on a chain, enter prices and check the feed is fresh. |
| A chain's pages went noindex | Its figures are older than 48 hours. Check the chain data feed on **Search pages**. |
| A results number vanished from the home page | It has no source. Add one on **Results stats**. |
| Emails queued keeps growing | Check the email settings and **Site health**. |
| The schema numbers differ on **Site health** | The site and the database are on different releases. Tell the developer. |
