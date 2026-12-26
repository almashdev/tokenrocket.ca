# The proposal and the weekly report are short forms in the app (REQ-135)

A proposal form stood on a phone with 8 lines and 6 milestones, about 40 empty boxes. The app now shows the used rows and opens the next one with "Add a line" or "Add a milestone"; the weekly report has "Add a figure". Every field is still sent, and older app builds show all rows as before.

With kit 0.99.12 a message that was sent also leaves its box in the app. Before, "Message sent" stood there with the same words and the button ready, so one more press sent it twice.

Needs kit 0.99.12 in the site and the app, and an app build. No migration. Test: `src/server/mobile-views/staff-views.test.ts`.

## For Sales
- In the app a proposal starts with one line and one milestone. Press Add a line or Add a milestone for the next one.
- A note or message leaves its box once it is sent.

## For Delivery
- In the app the weekly report starts with one figure. Press Add a figure for the next one.
