// How TokenRocket renders the @almash/ledger templates (@almash/kit/ledger). One place, used by the migration writer and by the
// test that keeps the migration equal to the package. Time zone is Toronto, never UTC: an evening event must land on its own day.
// Invoices are in USD or CAD; the books are in CAD. A USD amount is converted at the rate Finance keeps in Settings
// (ledger.usd_cad); with no rate set the entry does not post and becomes one to-do, so nothing is booked at a guessed rate.
export const LEDGER_PARAMS = {
  TZ: 'America/Toronto', STAFF_TABLE: 'app.staff', PARTY_TABLE: 'app.client', PAYABLE_CODE: '2000', PAYABLE_NAME: 'Client credits and refunds payable',
  CURRENCY_SQL: "'CAD'::text",
  TO_BASE_SQL: "case when lower(p_currency) = 'cad' then p_cents else round(p_cents * app.ledger_usd_cad())::bigint end", ACCOUNTING_URL: '/staff/accounting',
};
export const BEGIN = '-- >>> @almash/ledger (rendered, do not edit by hand)';
export const END = '-- <<< @almash/ledger';
export async function ledgerSql() {
  const { render, LEDGER_VERSION } = await import('../node_modules/@almash/kit/bin/ledger-render.mjs');
  const opt = { only: ['tables', 'functions', 'hooks'] };
  return { version: LEDGER_VERSION, sql: `${render('core', LEDGER_PARAMS, opt)}\n${render('chart-ca', LEDGER_PARAMS, { only: ['tables'] })}` };
}
