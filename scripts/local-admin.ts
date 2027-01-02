// Prints the SQL that sets the break-glass admin. Run on the server by the owner or the deploy:
//   node --experimental-strip-types scripts/local-admin.ts on    (asks for nothing: it makes a password and a code secret)
//   node --experimental-strip-types scripts/local-admin.ts off
// `on` needs the site's SESSION_SECRET in the environment: the authenticator secret is stored encrypted with a key made from it.
// Run `on` again after SESSION_SECRET changes. The password and the authenticator secret are shown once, here, and never stored in the repo.
import { randomBytes } from 'node:crypto';
import { hashPassword, sealTotp } from '../src/server/local-admin.ts';
import { newSecret, otpauthUri } from '@almash/kit/src/auth/totp.ts';

if (process.argv[2] === 'off') {
  console.log("select app.local_admin_set(null, null, false);");
} else {
  const password = randomBytes(18).toString('base64url'), secret = newSecret();
  const sealed = await sealTotp(secret, process.env.SESSION_SECRET?.trim()).catch((e: Error) => { console.error(`Nothing was made: ${e.message}. Set it to the value the site runs with.`); process.exit(1); });
  console.error(`Password (store in the password manager): ${password}`);
  console.error(`Authenticator: ${otpauthUri(secret, 'local-admin', 'TokenRocket break-glass')}`);
  console.log(`select app.local_admin_set('${hashPassword(password)}', '${sealed}', true);`);
}
