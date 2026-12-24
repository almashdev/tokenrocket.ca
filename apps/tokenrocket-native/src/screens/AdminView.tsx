import { ViewScreen } from '../ViewScreen';
import { StaffGate } from './StaffGate';

// Every Admin page (src/app/admin/**): the server view of the same path, behind the same phone unlock as the staff pages.
export const AdminView = ({ path }: { path: string }) => <StaffGate><ViewScreen path={path} /></StaffGate>;
