import { ViewScreen } from '../ViewScreen';

// The crypto payment page for one invoice: pick a coin, then the exact amount, the address and the network with copy
// buttons and a QR code. The view reloads every 20 seconds while a transfer is on its way, so the status moves by itself.
export const Pay = ({ path }: { path: string }) => <ViewScreen path={path} />;
