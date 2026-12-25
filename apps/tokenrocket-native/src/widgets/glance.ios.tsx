import { createWidget } from 'expo-widgets';
import { HomeIos } from '../../node_modules/@almash/kit/src/native-app/rn/glance/home-ios.tsx';
import { firstProps } from '../../node_modules/@almash/kit/src/native-app/rn/glance/first.ts';
import { look } from './look';
export default createWidget('Glance', HomeIos, firstProps(look));
