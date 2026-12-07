
export type StatusChangedEvent = {
  status: string;
};

export type NearbyTransportModuleEvents = {
  onStatusChanged: (
    event: StatusChangedEvent
  ) => void;
};
