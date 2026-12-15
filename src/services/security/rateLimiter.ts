
export class TokenBucket {

  private tokens: number;

  private lastRefill: number;

  constructor(

    private readonly capacity: number,

    private readonly refillPerSecond: number,

    private readonly clock: () => number =
      () => performance.now()

  ) {

    if (

      !Number.isFinite(capacity) ||

      capacity <= 0 ||

      !Number.isFinite(refillPerSecond) ||

      refillPerSecond <= 0

    ) {

      throw new Error(
        'Invalid rate limiter configuration.'
      );
    }

    this.tokens = capacity;

    this.lastRefill = this.clock();
  }

  private refill(): void {

    const now = this.clock();

    const elapsed = Math.max(

      0,

      now - this.lastRefill
    );

    this.lastRefill = Math.max(

      now,

      this.lastRefill
    );

    const recovered =

      (elapsed / 1000) *
      this.refillPerSecond;

    this.tokens = Math.min(

      this.capacity,

      this.tokens + recovered
    );
  }

  consume(cost = 1): boolean {

    if (

      !Number.isFinite(cost) ||

      cost <= 0 ||

      cost > this.capacity

    ) {

      return false;
    }

    this.refill();

    if (this.tokens < cost) {

      return false;
    }

    this.tokens -= cost;

    return true;
  }

  getAvailableTokens(): number {

    this.refill();

    return this.tokens;
  }
}
