import { ViewScreen } from '../ViewScreen';

// The client portal's pages (Projects, a project, Updates, Rewards, Profile with Delete my account): the server view drawn
// with the app's blocks (src/server/mobile-views/account.ts).
export const AccountView = ({ path }: { path: string }) => <ViewScreen path={path} />;
