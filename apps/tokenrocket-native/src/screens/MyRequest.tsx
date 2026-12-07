import { ViewScreen } from '../ViewScreen';

// The visitor's own enquiry, opened by the link in the confirmation email: what they sent and where it stands.
export const MyRequest = ({ path }: { path: string }) => <ViewScreen path={path} />;
