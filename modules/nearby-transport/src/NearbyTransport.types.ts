
export type PeerFoundEvent = {
  endpointId: string;
};

export type PeerLostEvent = {
  endpointId: string;
};

export type NearbyTransportModuleEvents = {
  onPeerFound: (event: PeerFoundEvent) => void;
  onPeerLost: (event: PeerLostEvent) => void;
};
