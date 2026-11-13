// Prints the SQL that sets the break-glass admin. Run on the server by the owner or the deploy:
//   node --experimental-strip-types scripts/local-admin.ts on    (asks for nothing: it makes a password and a code secret)
//   node --experimental-strip-types scripts/local-admin.ts off
// The password and the authenticator secret are shown once, here, and never stored in the repo.
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../src/server/local-admin.ts';
import { newSecret, otpauthUri } from '../packages/kit/src/auth/totp.ts';

if (process.argv[2] === 'off') {
  console.log("select app.local_admin_set(null, null, false);");
} else {
  const password = randomBytes(18).toString('base64url'), secret = newSecret();
  console.error(`Password (store in the password manager): ${password}`);
  console.error(`Authenticator: ${otpauthUri(secret, 'local-admin', 'TokenRocket break-glass')}`);
  console.log(`select app.local_admin_set('${hashPassword(password)}', '${secret}', true);`);
}
