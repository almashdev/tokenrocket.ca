// TokenRocket's words and link for the Search Console hand-off (pure, so it runs under node --test). The mechanism is the
// kit's createHandoff (@almash/kit/native-app/handoff); the server side is src/server/mobile-views/gsc-app.ts in the site.
export const SEO_CALLBACK = /^(?:https:\/\/(?:www\.)?tokenrocket\.ca\/app\/seo-callback|tokenrocket:\/\/\/?seo-callback)\?([^#]*)/;
export const HANDOFF_WORDS = {
  setup: 'The Google app keys are not on the server yet. See the owner steps, then connect.',
  google: 'Google did not finish the connection. Press Connect again.'
} as const;
