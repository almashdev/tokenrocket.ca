import { ViewScreen } from '../ViewScreen';

// The investor portal's Dashboard, Documents and Updates: the server view drawn with the app's blocks. A document opens
// through the portal's 5-minute private link.
export const InvestorView = ({ path }: { path: string }) => <ViewScreen path={path} />;
