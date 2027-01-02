// The pages that open with no signal once they were opened before (REQ-112, kit native-app/saved). Pure, for the test.
// Never here: proposals, payments and other links with a key in them, rewards, the profile, sign-in, a half-written enquiry, investors,
// and every staff and Admin page (other people's details).
export const KEEP: RegExp[] = [
  // the site's own pages
  /^\/v\/?$/, /^\/v\/contact$/,
  /^\/v\/(services|about|p|faq|how-we-work|privacy|terms|cancellation-policy|careers|more|case-studies|reviews|guide|notes|playbooks|tools|cost|compare|crypto|crypto-list|in|search)(\/|\?|$)/,
  // a client's own projects, results and updates
  /^\/v\/account$/, /^\/v\/account\/projects\/[^/?]+(\/reports(\?|$)|$)/, /^\/v\/account\/updates$/
];

const PRIVATE = /^(https:\/\/(www\.)?tokenrocket\.ca)?\/(proposal|pay|approve|review|my-request|unsubscribe|account\/(verify|delete|join))([/?]|$)/;
type Part = Record<string, unknown>;
const isPart = (v: unknown): v is Part => !!v && typeof v === 'object' && !Array.isArray(v);
const LEFT_OUT = { t: 'quiet', text: 'Money, documents, messages and what waits for your answer show with a signal.' };

/** A page without what must not stay on a phone: the parts the server marks `live_only`, and any link with a key in it. */
function parts(list: unknown[], out: { any: boolean }): unknown[] {
  return list.flatMap((b) => {
    if (!isPart(b)) return [b];
    if (b.live_only === true || (typeof b.to === 'string' && PRIVATE.test(b.to))) { out.any = true; return []; }
    return [{ ...b, ...(Array.isArray(b.blocks) ? { blocks: parts(b.blocks, out) } : {}), ...(Array.isArray(b.items) ? { items: parts(b.items, out) } : {}) }];
  });
}
/** What is written to the phone for one answer (the text the kit is about to seal). */
export function forPhone(text: string): string {
  const copy = JSON.parse(text) as { body?: { data?: Part } };
  const page = copy.body?.data;
  if (!page || !Array.isArray(page.blocks)) return text;
  const out = { any: false }, blocks = parts(page.blocks, out);
  return JSON.stringify({ ...copy, body: { ...copy.body, data: { ...page, blocks: out.any ? [LEFT_OUT, ...blocks] : blocks } } });
}
