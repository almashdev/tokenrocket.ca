import 'server-only';
import { rpc } from '@/lib/db/repo';
import { runSignedCopies } from '../files';

// R2 jobs in the minute tick. The database decides who is told what (app.notify writes the emails and the update in
// the client's account). TokenRocket sends no texts.
export const r2Jobs = () => rpc('r2_jobs');
export const staffDigests = async () => ({ morning: await rpc('staff_digests'), chosen: await rpc('staff_digests_more') });   // 0166: evening and weekly, for who asked
export const signedCopies = () => runSignedCopies();
