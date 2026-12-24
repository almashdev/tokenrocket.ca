// The Admin's list of personal pages (app.page_list) and its words, for the website and the phone app. Pure.
export interface PageRow { subject: string; handle: string; name: string; staff: string; live: boolean; taken_down: boolean; reason: string | null; domain: string | null; domain_live: boolean; full: boolean; until: string | null; leads: number; updated_at: string }
export const FULL_PAGE = 'The full page adds their own domain, has no limit on services and no "Powered by TokenRocket" line.';
export const pageState = (x: Pick<PageRow, 'live' | 'taken_down'>): { text: string; tone: 'hot' | 'ok' | 'muted' } =>
  x.taken_down ? { text: 'Taken down', tone: 'hot' } : x.live ? { text: 'Published', tone: 'ok' } : { text: 'Not published', tone: 'muted' };
