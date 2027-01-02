-- REQ-141: the To do for a waiting chat holds the person's last three messages and opens that chat.
select test.suite('words of a waiting chat');
insert into app.chat_conversation (id) values ('00000000-0000-4000-8000-0000000141c1');
insert into app.chat_message (conversation_id, sender, body) values ('00000000-0000-4000-8000-0000000141c1', 'visitor', 'Hello'), ('00000000-0000-4000-8000-0000000141c1', 'visitor', E'Is it\n  open today?');
update app.reply_event set received_at = now() - interval '3 hours' where ref = '00000000-0000-4000-8000-0000000141c1';
select app.reply_watch();
select test.eq('it opens the chat itself', (select t.url from app.todo t join app.watch_open w on w.todo_id = t.id where w.key = 'chat:00000000-0000-4000-8000-0000000141c1'), '/staff/chat?c=00000000-0000-4000-8000-0000000141c1');
select test.ok('it says what they wrote', (select t.detail like 'Waiting since %. They wrote: Hello / Is it open today?' from app.todo t join app.watch_open w on w.todo_id = t.id where w.key = 'chat:00000000-0000-4000-8000-0000000141c1'));
insert into app.chat_message (conversation_id, sender, body) values ('00000000-0000-4000-8000-0000000141c1', 'visitor', repeat('long ', 100));
select app.reply_watch();
select test.ok('a newer, long message joins it, cut short', (select t.detail like '%They wrote: Hello / Is it open today? / long %...' and length(t.detail) < 460 from app.todo t join app.watch_open w on w.todo_id = t.id where w.key = 'chat:00000000-0000-4000-8000-0000000141c1'));
select test.eq('no words, nothing added', app.reply_words(' '), '');
