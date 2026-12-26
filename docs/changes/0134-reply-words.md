# 0134: the To do of a person who waits says what they wrote (REQ-141)

Before: the To do said since when a chat or a client waited, not what they asked. The hub could not say it either.

Now: it also holds their last message, cut at 300 characters, and follows a newer one within a minute.

Guide: none, the To do is where it was. What's new: none. Undo: a new migration with the text of app.reply_watch put back.

Test: `db/tests/99_zz_reply_words.sql`.
