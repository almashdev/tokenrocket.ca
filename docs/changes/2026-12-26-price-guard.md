# A typed price is checked before the customer sees it (REQ-112)

Before: Sales or Delivery could type -5000 for -50 as the price of a change, and the client got the project at almost nothing.

Now (0122): all lower prices of a project together, offered or accepted, above 30 percent of its price need an Admin. So does a dearer change cut by more than that after the client got its price, and a written line of a sent proposal cut so that more than 30 percent comes off. A line taken off does not count. The percent is in Settings, Proposals and billing.

Test: `db/tests/99_zzz_price_guard.sql`.
