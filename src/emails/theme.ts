// The TokenRocket email theme: one layout for every email this business sends. Dark space background, red accent,
// the brand name as the header, the compliance line and address in the footer. No other brand appears here.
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

export const BRAND = { name: 'TokenRocket', bg: '#020408', panel: '#0a1628', text: '#f5f5f5', muted: '#9ca3af', accent: '#dc2626', accentDark: '#aa1400', font: "'Space Grotesk', 'Helvetica Neue', Arial, sans-serif" } as const;

export const esc = (s: unknown): string => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Subjects are one line and short; nothing a visitor typed can add a header. */
export const subjectLine = (s: string): string => s.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150);

export const button = (label: string, url: string): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="background:${BRAND.accent};border-radius:8px"><a href="${esc(url)}" style="display:inline-block;padding:14px 28px;color:#ffffff;font-family:${BRAND.font};font-size:16px;font-weight:600;text-decoration:none">${esc(label)}</a></td></tr></table>`;
export const para = (html: string): string => `<p style="margin:0 0 16px;font-family:${BRAND.font};font-size:16px;line-height:1.6;color:${BRAND.text}">${html}</p>`;
export const rows = (pairs: Array<[string, unknown]>): string =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 16px;width:100%">${pairs.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) =>
    `<tr><td style="padding:6px 12px 6px 0;font-family:${BRAND.font};font-size:14px;color:${BRAND.muted};white-space:nowrap;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-family:${BRAND.font};font-size:14px;color:${BRAND.text};word-break:break-word;overflow-wrap:anywhere">${esc(v)}</td></tr>`).join('')}</table>`;

export function layout(o: { title: string; preview: string; body: string; ctx: EmailContext }): string {
  const c = o.ctx;
  const footer = [
    c.complianceNote ? esc(c.complianceNote) : '',
    [c.legalName || BRAND.name, c.mailingAddress].filter(Boolean).map(esc).join(', '),
    c.deskEmail ? `Questions: <a href="mailto:${esc(c.deskEmail)}" style="color:${BRAND.muted}">${esc(c.deskEmail)}</a>` : '',
    c.unsubscribeUrl ? `<a href="${esc(c.unsubscribeUrl)}" style="color:${BRAND.muted}">Unsubscribe</a> from TokenRocket marketing email.` : ''
  ].filter(Boolean);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="dark"><title>${esc(o.title)}</title></head>`
    + `<body style="margin:0;padding:0;background:${BRAND.bg}"><div style="display:none;max-height:0;overflow:hidden">${esc(o.preview)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.bg}"><tr><td align="center" style="padding:32px 16px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">`
    + `<tr><td style="padding:0 0 20px"><a href="${esc(c.appUrl)}" style="font-family:${BRAND.font};font-size:24px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:0.5px">Token<span style="color:${BRAND.accent}">Rocket</span></a></td></tr>`
    + `<tr><td style="background:${BRAND.panel};border:1px solid rgba(220,38,38,0.25);border-top:3px solid ${BRAND.accent};border-radius:12px;padding:32px 28px">`
    + `<h1 style="margin:0 0 20px;font-family:${BRAND.font};font-size:22px;line-height:1.3;color:#ffffff">${esc(o.title)}</h1>${o.body}</td></tr>`
    + `<tr><td style="padding:20px 4px 0">${footer.map((f) => `<p style="margin:0 0 8px;font-family:${BRAND.font};font-size:12px;line-height:1.5;color:${BRAND.muted}">${f}</p>`).join('')}</td></tr>`
    + `</table></td></tr></table></body></html>`;
}
export const textFooter = (c: EmailContext): string => ['', '--', [c.legalName || BRAND.name, c.mailingAddress].filter(Boolean).join(', '), c.complianceNote ?? '', c.unsubscribeUrl ? `Unsubscribe: ${c.unsubscribeUrl}` : ''].filter((l, i) => i < 2 || l).join('\n');
