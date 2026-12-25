import { createWidget } from 'expo-widgets';
import { HomeAndroid } from '../../node_modules/@almash/kit/src/native-app/rn/glance/home-android.tsx';
import { firstProps } from '../../node_modules/@almash/kit/src/native-app/rn/glance/first.ts';
import { look } from './look';
export default createWidget('Glance', HomeAndroid, firstProps(look));
