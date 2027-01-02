import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeSender, mimeMessage, runOutbox } from '@almash/kit/email';
import { inviteFile, inviteIcs, withInvite, type Invite } from './invite-ics.ts';

const v: Invite = { method: 'REQUEST', uid: 'b1f0c8de-0000-4000-8000-000000000001@tokenrocket.ca', sequence: 0, kind: 'milestone', on: '2027-02-28', title: 'Strategy, first plan', project_name: 'Orbit', project_id: 'p1' };
const o = { to: 'a-person-with-a-rather-long-address@staff.example.test', from: 'TokenRocket <team@tokenrocket.ca>', appUrl: 'https://tokenrocket.example.test', stamp: new Date('2027-01-02T12:00:00Z') };
const lines = (s: string) => s.replace(/\r\n /g, '').split('\r\n');
test('a whole day in the calendar, by the project name alone, that asks for no answer (0164)', () => {
  const t = inviteIcs(v, o), l = lines(t);
  for (const want of ['METHOD:REQUEST', `UID:${v.uid}`, 'SEQUENCE:0', 'DTSTART;VALUE=DATE:20270228', 'DTEND;VALUE=DATE:20270301', 'SUMMARY:Orbit: milestone due', 'TRANSP:TRANSPARENT', 'STATUS:CONFIRMED', 'TRIGGER:PT9H', 'PRODID:-//TokenRocket//Projects//EN']) assert.ok(l.includes(want), want);
  assert.ok(l.some((x) => x.startsWith('ATTENDEE;') && x.includes('RSVP=FALSE') && x.endsWith(`mailto:${o.to}`)));
  assert.ok(!/VTIMEZONE|TZID|Almash/.test(t)); assert.ok(t.endsWith('END:VCALENDAR\r\n'));
  assert.ok(t.split('\r\n').every((x) => Buffer.byteLength(x) <= 75), 'folded lines');
});
test('a cancellation keeps the UID, moves the sequence and rings no alarm', () => {
  const l = lines(inviteIcs({ ...v, method: 'CANCEL', sequence: 2 }, o));
  for (const want of ['METHOD:CANCEL', 'STATUS:CANCELLED', 'SEQUENCE:2', `UID:${v.uid}`]) assert.ok(l.includes(want), want);
  assert.ok(!l.includes('BEGIN:VALARM'));
  assert.match(inviteFile({ ...v, method: 'CANCEL' }, o).content_type, /^text\/calendar; method=CANCEL/);
});
test('the email leaves with the file on it', async () => {
  const fake = new FakeSender(), row = { id: '1', to: o.to, subject: 'In your calendar: Orbit', html: '<p>x</p>', text: 'x', category: 'staff' as const, attempts: 0 };
  const [out] = await runOutbox([row], o.from, withInvite({ ses: fake }, inviteFile(v, o)), { now: Date.now(), suppressed: new Set(), unsubscribed: new Set(), sesUsedToday: 0, sesDailyCap: 10, sesEnabled: true, quiet: { from: 21, until: 8, offsetMinutes: -300 } });
  assert.equal(out!.status, 'sent');
  assert.match(mimeMessage(fake.sent[0]!), /Content-Type: text\/calendar; method=REQUEST; charset=UTF-8; name="invite.ics"/);
});
