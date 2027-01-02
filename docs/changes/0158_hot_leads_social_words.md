# 0158_hot_leads_social_words: the hottest lead first, and a social plan with words (REQ-008, REQ-009)

Leads. Before: the lead lists were newest first and showed a score with no reason. Now every lead list starts with the hottest open lead, says why in one line (budget, launch date, number of services, came back on another day) and puts closed leads last. The list tools still sort by newest. New function `app.lead_why`, called only by `app.lead_row`.

Social. Before: each draft was "Draft for x: topic", always a photo. Now each of the eight topics in Settings has a caption, a format (photo, carousel or video) and the page it opens, in `app.social_topic`. A topic an Admin adds without words stays a draft that staff write. Nothing posts by itself: staff approve each post.

Test: `db/tests/62_hot_leads_social_words.sql`.
