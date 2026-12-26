# The app's live chat stays above the keyboard on every screen (REQ-120)

**Fault.** The chat page of the app counted the space above it (a bar of 54 points). On an iPad, and beside the side bar of an open iPhone Duo, that number can be wrong, and the Send button can stand under the keyboard.

**Now** the page is the shared Almash chat (kit 0.112.2, `native-app/ChatTalk`), which measures where the page ends when the keyboard comes up. TokenRocket's own copy of the chat's logic is gone. New with it: words that did not go out are not shown twice, Send stands beside the box, and the last message is asked for again when the signal went away.

Also: `db/tests/99_zzz_agents_always.sql` took one of three chats in no fixed order, and one of them had a newer message. It stopped a release. It takes the one that fits now.

Checked in the browser build at eight sizes: phone, iPad, and the iPhone Duo folded, open, tall and in Split View. The keyboard itself is checked on the Simulator (`scripts/sim`, `typing`), which waits for a Mac.

Guide: none. What's new: none.
