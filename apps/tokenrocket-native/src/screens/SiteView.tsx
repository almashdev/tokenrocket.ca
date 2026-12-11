import { ViewScreen } from '../ViewScreen';

// Every public page drawn from its server view: services, a service, the chain and cost pages, comparisons, crypto, places, notes,
// the guide, legal pages, careers, search and More. One component; the server view decides what is on the page.
export const SiteView = ({ path }: { path: string }) => <ViewScreen path={path} />;
