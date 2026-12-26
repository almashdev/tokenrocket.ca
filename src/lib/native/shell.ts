// The store app shell (apps/*/capacitor.config.ts adds the user agent token): this brand's values for the kit's one
// implementation (@almash/kit/native/shell, REQ-078). Keep the token and app id in step with the Capacitor config.
import { nativeShell } from '@almash/kit/native/shell';
export type { AppPlatform, AppShell } from '@almash/kit/native/shell';

const shell = nativeShell({ uaName: 'TokenRocketApp', appId: 'ca.tokenrocket.app', hosts: ['tokenrocket.ca', 'www.tokenrocket.ca'],
  // downloads stay in the browser so the file opens; /app/* (the staff sign-in callback) opens in the app
  excludePaths: ['/account/documents/*', '/account/invoices/*', '/account/projects/*/wallet', '/account/projects/*/calendar', '/investor/file/*', '/investor/documents/*', '/investor/send-link', '/investor/sign-out',
    '/staff/invoices/*', '/staff/documents/*', '/staff/payments/export', '/staff/accounting/export', '/staff/bug-reports/shot', '/admin/company-documents/file', '/admin/investors/version/*',
    // a document to sign is read and signed in the browser: its link is private to one person
    '/sign/*',
    // a referral link counts the visit on the website, and the website's own Search Console connect finishes there
    // and the Almash login ends in the browser that started it
    '/r/*', '/account/almash/*', '/admin/seo/connect', '/admin/seo/callback', '/robots.txt', '/indexnow.txt', '/healthz'] });
export const { APP_UA, APP_ID, appShellOf, isAppShell, SHELL_MARK_SCRIPT, appPathOf, appleAppSiteAssociation, androidAssetLinks } = shell;
