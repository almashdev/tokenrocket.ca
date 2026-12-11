import { ViewScreen as KitViewScreen } from '@almash/kit/native-app/ViewScreen';
import { views } from './session';
import { go } from './nav';
import { upload } from './files';
import { startHandoff } from './handoff';

// The one screen every website page and portal screen renders through (REQ-094): the kit's ViewScreen, wired to TokenRocket's
// API client, navigation, file upload and hand-off.
export function ViewScreen({ path, extra }: { path: string; extra?: Record<string, string> }) {
  return <KitViewScreen path={path} extra={extra} views={views} go={go} upload={upload} startHandoff={startHandoff} />;
}
