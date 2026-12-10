
export type PublicationStatus =
  | 'published'
  | 'limit_reached'
  | 'expired'
  | 'withdrawn';

export type Publication = {

  id: string;

  content: string;

  createdAt: number;

  expiresAt: number;

  status: PublicationStatus;

  recipientCount: number;
};

export type PublishResult =
  | {
      status: 'success';
      publication: Publication;
    }
  | {
      status: 'invalid';
    }
  | {
      status: 'daily_limit';
    };

export type PublicationSnapshot = {

  publications: Publication[];

  dailyCount: number;

  remainingToday: number;
};
