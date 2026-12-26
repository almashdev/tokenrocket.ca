// Lens (REQ-103): TokenRocket's private pages on top of the kit's list (kit lens/model.ts lensSkip). The recorder and /api/lens both use it.
export const LENS_SKIP = /^\/(my-request|proposal|sign|review|approve|enquire|enquiry|enquiries|onboarding|get-started)(\/|$)/i;
