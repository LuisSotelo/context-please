
import {
  TokenBucket,
} from '../services/security/rateLimiter';

function assert(
  condition: boolean,
  label: string
): void {

  if (!condition) {

    throw new Error(
      `Abuse protection test failed: ${label}`
    );
  }

  console.log(`[PASS] ${label}`);
}

export function runAbuseTests(): void {

  let time = 0;

  const clock = () => time;

  const limiter =
    new TokenBucket(60, 4, clock);

  // 1. Initial capacity.
  assert(

    limiter.getAvailableTokens() === 60,

    'Initial packet capacity'
  );

  // 2. Consume a token.
  assert(

    limiter.consume() &&

    limiter.getAvailableTokens() === 59,

    'Packet consumes one token'
  );

  // 3. Exhaust capacity.
  assert(

    limiter.consume(59),

    'Initial burst supported'
  );

  // 4. Reject excessive packets.
  assert(

    !limiter.consume(),

    'Excessive packets rejected'
  );

  // 5. Recover four tokens per second.
  time += 1000;

  assert(

    limiter.getAvailableTokens() === 4,

    'Correct refill rate'
  );

  // 6. Recovered capacity is usable.
  assert(

    limiter.consume(4),

    'Recovered capacity is usable'
  );

  // 7. Capacity never exceeds maximum.
  time += 60_000;

  assert(

    limiter.getAvailableTokens() === 60,

    'Maximum capacity enforced'
  );

  // 8. Invalid packet cost.
  assert(

    !limiter.consume(-1) &&

    !limiter.consume(0) &&

    !limiter.consume(NaN) &&

    !limiter.consume(Infinity),

    'Invalid token costs rejected'
  );

  // 9. Independent participants.
  const anotherPeer =
    new TokenBucket(60, 4, clock);

  limiter.consume(60);

  assert(

    anotherPeer.getAvailableTokens() === 60,

    'Peer rate limits are independent'
  );

  // 10. Backward clock movement.
  time -= 1000;

  assert(

    limiter.getAvailableTokens() === 0,

    'Backward clock does not grant tokens'
  );

  console.log(
    'All abuse protection self-tests passed.'
  );
}
