import { ViewScreen } from '../ViewScreen';
import { StaffGate } from './StaffGate';

// Every staff portal page (src/app/staff/**): the server view of the same path, behind the Face ID, fingerprint or passcode unlock.
export const StaffView = ({ path }: { path: string }) => <StaffGate><ViewScreen path={path} /></StaffGate>;
