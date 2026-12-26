// The TokenRocket email theme: one layout for every email this business sends. Dark space background, red accent,
// the brand name as the header, the compliance line and address in the footer. No other brand appears here.
import { CONTENT_END, CONTENT_START, contentRange } from '@almash/kit/email';

export interface EmailContext {
  appUrl: string;
  legalName?: string;
  mailingAddress?: string;
  deskEmail?: string;
  complianceNote?: string;
  /** Marketing only: the one-click unsubscribe address. */
  unsubscribeUrl?: string;
}
export interface Rendered { subject: string; html: string; text: string }

export const BRAND = { name: 'TokenRocket', bg: '#020408', panel: '#0a1628', text: '#f5f5f5', muted: '#9ca3af', accent: '#dc2626', accentText: '#f87171', accentDark: '#aa1400', font: "'Space Grotesk', 'Helvetica Neue', Arial, sans-serif" } as const;

export const esc = (s: unknown): string => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Subjects are one line and short; nothing a visitor typed can add a header. */
export const subjectLine = (s: string): string => short(s, 100);
/** One line, cut at a word: a long project name must not push the point of the subject off the screen. */
export const short = (v: unknown, max = 40): string => {
  const t = String(v ?? '').replace(/\s+/g, ' ').trim(), c = [...t];
  return c.length <= max ? t : `${c.slice(0, max - 3).join('').replace(/\s+\S*$/, '')}...`;
};

export const button = (label: string, url: string): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td bgcolor="${BRAND.accent}" style="background:${BRAND.accent};border-radius:8px"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-family:${BRAND.font};font-size:16px;font-weight:600;text-decoration:none">${esc(label)}</a></td></tr></table>`;
export const para = (html: string): string => `<p style="margin:0 0 16px;overflow-wrap:anywhere;font-family:${BRAND.font};font-size:16px;line-height:1.6;color:${BRAND.text}">${html}</p>`;
/** A short list, one line each. */
export const bullets = (lines: string[]): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;width:100%">${lines.map((l) =>
    `<tr><td style="padding:6px 10px 6px 0;font-family:${BRAND.font};font-size:16px;line-height:1.5;color:${BRAND.accentText};vertical-align:top;width:12px">&bull;</td><td style="padding:6px 0;font-family:${BRAND.font};font-size:16px;line-height:1.5;color:${BRAND.text};overflow-wrap:anywhere">${esc(l)}</td></tr>`).join('')}</table>`;
export const rows = (pairs: Array<[string, unknown]>): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;width:100%">${pairs.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) =>
    `<tr><td width="116" style="width:116px;padding:6px 12px 6px 0;font-family:${BRAND.font};font-size:14px;color:${BRAND.muted};vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-family:${BRAND.font};font-size:14px;color:${BRAND.text};overflow-wrap:anywhere">${esc(v)}</td></tr>`).join('')}</table>`;

/** The frame of every email: mark and name, one panel, the legal lines. The name is text, so it reads with pictures off;
 *  colours are given twice (attribute and style) for clients that drop one of them. */
export function frame(o: { title: string; preview: string; content: string; ctx: EmailContext }): string {
  const c = o.ctx;
  const footer = [
    c.complianceNote ? esc(c.complianceNote) : '',
    [c.legalName || BRAND.name, c.mailingAddress].filter(Boolean).map(esc).join(', '),
    c.deskEmail ? `Questions: <a href="mailto:${esc(c.deskEmail)}" style="color:${BRAND.muted}">${esc(c.deskEmail)}</a>` : '',
    c.unsubscribeUrl ? `<a href="${esc(c.unsubscribeUrl)}" style="color:${BRAND.muted}">Unsubscribe</a> from TokenRocket marketing email.` : ''
  ].filter(Boolean);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(o.title)}</title></head>`
    + `<body bgcolor="${BRAND.bg}" style="margin:0;padding:0;background:${BRAND.bg}"><div style="display:none;max-height:0;overflow:hidden">${esc(o.preview)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${BRAND.bg}" style="background:${BRAND.bg}"><tr><td align="center" style="padding:32px 16px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;text-align:left">`
    + `<tr><td style="padding:0 0 20px"><a href="${esc(c.appUrl)}" style="font-family:${BRAND.font};font-size:24px;line-height:36px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:0.5px"><img src="${esc(c.appUrl)}/apple-icon.png" width="36" height="36" alt="" style="display:inline-block;vertical-align:middle;border:0;border-radius:8px;margin-right:10px">Token<span style="color:${BRAND.accent}">Rocket</span></a></td></tr>`
    + `<tr><td bgcolor="${BRAND.panel}" style="background:${BRAND.panel};border:1px solid #3a1a2a;border-top:3px solid ${BRAND.accent};border-radius:12px;padding:32px 24px;font-family:${BRAND.font};font-size:16px;line-height:1.6;color:${BRAND.text}">${CONTENT_START}${o.content}${CONTENT_END}</td></tr>`
    + `<tr><td style="padding:20px 4px 0">${footer.map((f) => `<p style="margin:0 0 8px;font-family:${BRAND.font};font-size:12px;line-height:1.5;color:${BRAND.muted}">${f}</p>`).join('')}</td></tr>`
    + `</table></td></tr></table></body></html>`;
}
export const layout = (o: { title: string; preview: string; body: string; ctx: EmailContext }): string =>
  frame({ ...o, content: `<h1 style="margin:0 0 20px;font-family:${BRAND.font};font-size:22px;line-height:1.3;color:#ffffff;overflow-wrap:anywhere">${esc(o.title)}</h1>${o.body}` });
/** The kit's investor emails in this frame: their own words and button (between the kit's content marks), our look. */
export function investorHtml(html: string, title: string, ctx: EmailContext): string {
  const r = contentRange(html);
  return r ? frame({ title, preview: title, content: html.slice(r[0] + CONTENT_START.length, r[1] - CONTENT_END.length), ctx }) : html;
}
export const textFooter = (c: EmailContext): string => ['', '--', [c.legalName || BRAND.name, c.mailingAddress].filter(Boolean).join(', '), c.complianceNote ?? '', c.deskEmail ? `Questions: ${c.deskEmail}` : '', c.unsubscribeUrl ? `Unsubscribe: ${c.unsubscribeUrl}` : ''].filter((l, i) => i < 2 || l).join('\n');
