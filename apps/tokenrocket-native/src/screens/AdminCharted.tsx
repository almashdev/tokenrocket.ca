import { View } from 'react-native';
import { ViewScreen } from '../ViewScreen';
import { AdminCharts } from './AdminChart';

// An Admin page with its charts above the page: stats, KPIs, site health, SEO and self-healing.
export const AdminCharted = ({ path }: { path: string }) => (
  <View style={{ flex: 1 }}>
    <AdminCharts path={path} />
    <ViewScreen path={path} />
  </View>
);
