import { ViewScreen } from '../ViewScreen';
import { AdminCharts } from './AdminChart';
import { StaffGate } from './StaffGate';

// An Admin page with its charts at the top of the page, scrolling with it: stats, KPIs, site health and self-healing.
export const AdminCharted = ({ path }: { path: string }) => <StaffGate><ViewScreen path={path} top={<AdminCharts path={path} />} /></StaffGate>;
