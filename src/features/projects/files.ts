// The files a client puts on a project (0163): the words both sides read, for the pages and the app views. Pure.
export const FILE_MAX = 20 * 1024 * 1024;
export const FILE_TYPES = 'application/pdf,image/jpeg,image/png';
export interface ProjectFile { id: string; name: string; type: string; bytes: number; created_at: string }
export interface FilesNote { months: number | null; gone: number; gone_at: string | null }

/** "PDF, 1.2 MB" */
export const fileFacts = (f: Pick<ProjectFile, 'type' | 'bytes'>): string => `${{ 'application/pdf': 'PDF', 'image/png': 'PNG picture' }[f.type] ?? 'JPG picture'}, ${f.bytes >= 1048576 ? `${(f.bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(f.bytes / 1024))} KB`}`;
/** How long they stay, and what was deleted already. Empty while the clean-up is off and nothing went. */
export const filesNote = (n: FilesNote, day: (iso: string) => string): string => [
  n.gone && n.gone_at ? `${n.gone} ${n.gone === 1 ? 'file was' : 'files were'} deleted on ${day(n.gone_at).replace(/\.$/, '')}.` : '',
  n.months ? `Files are deleted ${n.months} ${n.months === 1 ? 'month' : 'months'} after the project ends. Signed documents and invoices stay.` : ''].filter(Boolean).join(' ');
