# 0100: pictures sent in the background (REQ-112)

- Bug reports in the phone app: one picker in place of three file fields. Up to 6 pictures at once from the phone's own photos, sent while the person writes. The report waits for its pictures and goes by itself.
- My page: the photo goes in the background, on the website and in the phone app.
- `app.upload_receipt` ties the key a device made to the person and the place, so a picture or a report sent again after a lost answer is stored once. Another person's key finds nothing. Size and real type are checked before anything is stored.
- A picture waits for its report in a private folder of its sender (`bug-reports/waiting/<staff id>`). A report can name only its sender's own pictures, and what no report took is deleted after 8 days.
- Signing out, or another person signing in, clears the queue. `GET /session` tells the app which staff member its token belongs to.
- An older app still gets the three fields and the photo form, and both still work.
- The app has a new native part, `expo-image-picker`, so it needs a new store build: version 1.2.0, build 2. The picker needs no permission to read photos, and the camera stays blocked on Android.
- Left as they are: company documents and investor documents (one PDF with its details), and the website's Report a bug (pictures are already many, part of one form).

Backward compatible: a new table and functions, and the previous image runs on this schema. Test: db/tests/56_uploads.sql, tests/e2e/app-views.spec.ts, tests/e2e/personal-page.spec.ts, apps/tokenrocket-native/src/picture-forms.test.ts.

## For staff
- **Bug reports** in the phone app: choose up to 6 pictures at once. **My page**: the photo is saved while you carry on.
