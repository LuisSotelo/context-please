
import {
  NativeModule,
  requireNativeModule,
} from 'expo';

import type {
  NearbyTransportModuleEvents,
} from './NearbyTransport.types';

declare class NearbyTransportModule
  extends NativeModule<NearbyTransportModuleEvents> {

  hello(): string;

  testConnection(): Promise<boolean>;
}

export default requireNativeModule<NearbyTransportModule>(
  'NearbyTransport'
);
