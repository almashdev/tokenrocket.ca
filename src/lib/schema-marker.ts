// The newest migration in db/migrations. A unit test fails until this equals the highest file number.
export const SCHEMA_MARKER = '0045';
export const SLUG = 'tokenrocket';
export const APP_VERSION = process.env.APP_VERSION ?? 'dev';
