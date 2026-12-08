
export type PeerEvent = {
  endpointId: string;
};

export type MessageEvent = {
  endpointId: string;
  message: string;
};

export type PayloadDeliveredEvent = {
  endpointId: string;
  payloadId: string;
};

export type TransportErrorEvent = {
  endpointId: string;
  message: string;
};

export type NearbyTransportModuleEvents = {
  onPeerFound: (event: PeerEvent) => void;

  onPeerLost: (event: PeerEvent) => void;

  onConnectionEstablished: (
    event: PeerEvent
  ) => void;

  onDisconnected: (event: PeerEvent) => void;

  onMessageSent: (event: MessageEvent) => void;

  onMessageReceived: (
    event: MessageEvent
  ) => void;

  onPayloadDelivered: (
    event: PayloadDeliveredEvent
  ) => void;

  onTransportError: (
    event: TransportErrorEvent
  ) => void;
};