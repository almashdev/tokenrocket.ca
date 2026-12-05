// Server settings from the environment. Names only live in .env.example; values never enter the repo.
const v = (k: string): string | undefined => { const x = process.env[k]; return x && x.trim() ? x.trim() : undefined; };

export const env = {
  get appUrl() { return (v('APP_URL') ?? 'https://tokenrocket.ca').replace(/\/$/, ''); },
  get appEnv() { return v('APP_ENV') ?? 'development'; },
  get isProd() { return this.appEnv === 'production'; },
  get staging() { return this.appEnv === 'staging'; },
  get databaseUrl() { return v('DATABASE_URL'); },
  get hubInternalUrl() { return v('HUB_INTERNAL_URL'); },
  get hubPublicUrl() { return v('HUB_PUBLIC_URL') ?? 'https://hub.almash.ca'; },
  get hubIssuer() { return v('HUB_ISSUER') ?? 'https://hub.almash.ca'; },
  get sessionSecret() { return v('SESSION_SECRET'); },
  /** hub_to_biz keys this app accepts on /internal/v1 (two during a rotation). */
  get internalKeys(): Record<string, string | undefined> {
    const out: Record<string, string | undefined> = {};
    const a = v('INTERNAL_KEY_ID'), b = v('INTERNAL_KEY_ID_NEXT');
    if (a) out[a] = v('INTERNAL_KEY_SECRET');
    if (b) out[b] = v('INTERNAL_KEY_SECRET_NEXT');
    return out;
  },
  /** biz_to_hub key for the calls this app makes to the hub (SSO exchange and check). */
  get hubKey() { const id = v('HUB_KEY_ID'), secret = v('HUB_KEY_SECRET'); return id && secret ? { id, secret } : null; },
  /** Overrides the host of the central careers feed (tests, staging). */
  get careersFeedUrl() { return v('CAREERS_FEED_URL'); },
  /** Google OAuth client for Search Console (Admin > SEO). */
  get googleKeys() { const id = v('GOOGLE_OAUTH_CLIENT_ID'), secret = v('GOOGLE_OAUTH_CLIENT_SECRET'); return id && secret ? { id, secret } : null; },
  /** `fake` answers Search Console and the chain feed from fixtures (local and CI only; refused in production). */
  get dataMode() { const m = v('DATA_MODE'); return m === 'fake' && !this.isProd ? 'fake' : 'live'; },
  /** Firebase service account JSON for phone alerts (docs/apps/publish.md). Without it, production queues wait. */
  get fcmServiceAccount() { return v('FCM_SERVICE_ACCOUNT'); },
  get tickSecret() { return v('TICK_SECRET'); },
  get rateSalt() { return v('RATE_SALT') ?? 'dev-only-salt'; },
  get turnstileSiteKey() { return v('TURNSTILE_SITE_KEY'); },
  get turnstileSecret() { return v('TURNSTILE_SECRET'); },
  get unsubscribeSecret() { return v('UNSUBSCRIBE_SECRET') ?? v('SESSION_SECRET'); },
  /** The server's own model for the live chat (Ollama). No other AI service is used. */
  get llmUrl() { return v('LLM_URL'); },
  get llmModel() { return v('LLM_MODEL') ?? ''; },
  /** Apple Wallet pass (the five values come from the Apple Developer account, docs/almash-port/wallet-pass-owner-steps.md in the almash repo). */
  get wallet() { return { cert: v('WALLET_PASS_CERT'), key: v('WALLET_PASS_KEY'), wwdr: v('WALLET_WWDR_CERT'), passTypeId: v('WALLET_PASS_TYPE_ID'), teamId: v('WALLET_TEAM_ID') }; },
  get resendKey() { return v('RESEND_API_KEY'); },
  get snsTopicArn() { return v('SES_SNS_TOPIC_ARN'); },
  /** `fake` records mail in memory and marks it sent (local and CI). */
  get emailMode() { return v('EMAIL_MODE') ?? (this.isProd ? 'live' : 'fake'); },
  raw: v
};
