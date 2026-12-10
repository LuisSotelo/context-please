export type AppTab =
  | 'discover'
  | 'inbox'
  | 'my-gossip';

export type NavigationItem = {
  id: AppTab;
  label: string;
  icon: string;
};