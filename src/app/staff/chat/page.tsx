import '@almash/kit/chat/chat.css';
import { ChatInbox } from '@almash/kit/chat/inbox';
import { requireStaff } from '@/server/staff-session';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Live chat' };
export default async function Page() {
  await requireStaff();
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-sans font-extrabold text-white">Live chat</h1>
      <p className="text-sm text-white/70">Visitors who chat with the assistant, and the ones waiting for a person. Take a chat to answer it; a note is never shown to the visitor.</p>
      <ChatInbox endpoint="/api/staff/chat" />
    </div>
  );
}
