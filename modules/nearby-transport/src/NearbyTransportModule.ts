
import {
  NativeModule,
  requireNativeModule,
} from 'expo';

import type {
  NearbyTransportModuleEvents,
} from './NearbyTransport.types';

declare class NearbyTransportModule
  extends NativeModule<NearbyTransportModuleEvents> {

  startAdvertising(): Promise<boolean>;

  startDiscovery(): Promise<boolean>;

  stopAdvertising(): void;

  stopDiscovery(): void;

  stopAll(): void;

  sendMessage(
    endpointId: string,
    message: string
  ): Promise<boolean>;
}

export default requireNativeModule<NearbyTransportModule>(
  'NearbyTransport'
);
