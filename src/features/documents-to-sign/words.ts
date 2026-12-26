import type { SignWords } from '@almash/kit/sign-docs';

/** The words of TokenRocket for the kit's documents to sign. */
export const SIGN_WORDS: SignWords = { brand: 'TokenRocket', find: 'a client, a lead or a referral partner', party: { client: 'Client', lead: 'Lead', partner: 'Referral partner' }, timeZone: 'America/Toronto', base: '/staff/to-sign', api: '/api/staff/sign-doc' };
