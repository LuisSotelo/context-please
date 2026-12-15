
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

  startBackgroundMode(): Promise<boolean>;

  stopBackgroundMode(): Promise<boolean>;

  sendMessage(
    endpointId: string,
    message: string
  ): Promise<boolean>;

  disconnectPeer(
    endpointId: string
  ): Promise<boolean>;
}

export default requireNativeModule<NearbyTransportModule>(
  'NearbyTransport'
);
