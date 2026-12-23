# @esportsplus/random

Cryptographically secure random utilities with optional seeded/provably fair mode.

```bash
pnpm add @esportsplus/random
```

```ts
import { rng, shuffle } from '@esportsplus/random';
```

All functions except the `rng.*` helpers accept an optional `seed` string as the last argument for reproducible results. Invalid arguments throw an error.

---

## Functions

### `alphanumeric(length, seed?)`
Generate random alphanumeric string.

```ts
alphanumeric(8);           // "Kj3mX9pL"
alphanumeric(8, 'seed');   // Reproducible result
```

---

### `between(items, seed?)`
Pick 2 unique items from array. Useful for matchmaking/pairings.

```ts
between(['a', 'b', 'c', 'd']);  // ['b', 'd']
```

---

### `coinflip(seed?)`
50/50 true/false.

```ts
coinflip();        // true or false
coinflip('seed');  // Reproducible result
```

---

### `exponential(lambda, seed?)`
Exponential distribution. Useful for time-between-events simulation.

```ts
exponential(1.5);  // 0.234...
```

---

### `gaussian(mean, stddev, seed?)`
Normal/Gaussian distribution. Useful for realistic simulations.

```ts
gaussian(100, 15);  // ~100 with stddev 15
```

---

### `groups(items, total, seed?)`
Randomly split array into N groups.

```ts
groups([1, 2, 3, 4, 5, 6], 2);  // [[3, 1, 5], [6, 2, 4]]
```

---

### `hex(length, seed?)`
Generate random hex string.

```ts
hex(16);  // "a3f2b1c9e4d8f0a2"
```

---

### `item(map, seed?)`
Weighted random selection from Map. Items with a weight of 0 are never selected, at least one weight must be above 0.

```ts
let rewards = new Map([
    ['common', 70],
    ['rare', 25],
    ['legendary', 5]
]);

item(rewards);  // 'common' (70% chance)
```

---

### `pick(items, count, seed?)`
Pick N items with replacement (duplicates allowed).

```ts
pick([1, 2, 3, 4, 5], 3);  // [2, 2, 5] (same item can repeat)
```

---

### `range(min, max, integer?, seed?)`
Random number in range. Set `integer=true` for whole numbers, both ends included. Throws if there is no whole number between `min` and `max`.

```ts
range(0, 100);              // 42.7381...
range(1, 10, true);         // 7
range(1, 10, true, 'seed'); // Reproducible integer
```

---

### `rng(seed?)`
Core random number generator. Returns a number in `[0, 1)`. Without a seed, uses `crypto.getRandomValues`. With a seed, returns the first draw of that seed's HMAC-SHA256 sequence, so the same seed always returns the same number.

```ts
rng();            // 0.7234... (crypto random)
rng('my-seed');   // Deterministic result
```

---

### `rng.combine(server, client, nonce)`
Create the seed for one [provably fair outcome](#provably-fair-outcomes). `nonce` is a whole number, 0 or higher.

```ts
rng.combine('server', 'client', 0);  // '7e1afbb70d2faa4e...' (64 chars)
```

---

### `rng.commit(server)`
SHA-256 hash of a server seed. Publish it before a [provably fair outcome](#provably-fair-outcomes).

```ts
rng.commit('server');  // 'b3eacd33433b31b5...' (64 chars)
```

---

### `rng.seed()`
Generate a cryptographically secure 64-character hex string. Use it for server seeds.

```ts
rng.seed();  // 'a1b2c3d4e5f6...' (64 chars)
```

---

### `roll(numerator, denominator, seed?)`
Roll "N in D" chance.

```ts
roll(1, 100);   // 1% chance (1 in 100)
roll(25, 100);  // 25% chance
roll(1, 6);     // ~16.7% chance (1 in 6)
```

---

### `sample(items, count, seed?)`
Pick N unique items (no duplicates).

```ts
sample([1, 2, 3, 4, 5], 3);  // [4, 1, 5] (each item appears once max)
```

---

### `shuffle(values, seed?)`
Fisher-Yates shuffle. Mutates original array.

```ts
shuffle([1, 2, 3, 4, 5]);  // [3, 1, 5, 2, 4]
```

---

## Seeded Mode

Same seed and same arguments = same result.

```ts
range(1, 100, true, 'my-seed');  // Always the same integer
shuffle([1, 2, 3, 4, 5], 'my-seed');  // Always the same order
```

- Every call restarts the sequence of its seed. Use a new seed for each outcome, two calls with one seed are related.
- An empty string counts as no seed.
- Anyone who knows the seed knows the result. Keep it secret until the outcome is final.

---

## Provably Fair Outcomes

Lets users check that an outcome was not changed after they joined.

```ts
// 1. Before the game: keep 'server' secret, publish 'commitment'
let server = rng.seed(),
    commitment = rng.commit(server);

// 2. The user picks 'client' after seeing the commitment, 'nonce' counts up by one for each outcome
let seed = rng.combine(server, client, nonce);

// 3. Use the seed for exactly one outcome
let winner = pick(players, 1, seed);

// 4. When the game or season ends: publish 'server', then start over with a new one
```

This only proves fairness if:

- The commitment is published **before** the client seed is known. Otherwise the server seed can be chosen to fit.
- The client seed is not chosen by the operator.
- Nonces are never skipped or reused, and users can see which one was used.
- The function, its arguments and the order of the items are public.
- `server` stays secret until it is retired. Anyone who has it can predict every remaining outcome.

### Verifying a result

With this package:

```ts
rng.commit(server) === commitment;
pick(players, 1, rng.combine(server, client, nonce));  // Same winner
```

Without it, in any language:

1. `commitment` = SHA-256 of `server`
2. `seed` = HMAC-SHA256 with key `server` and message `client:nonce`
3. Block `n` = HMAC-SHA256 with key `seed` and message `n`, for `n` = 0, 1, 2...
4. Split each block into 8 big endian 32-bit integers and divide each by 2^32. These are the draws, in order.

Keys and messages are UTF-8 text, and hashes are lowercase hex. Seeds are used as text, do not decode the hex first. `nonce` and `n` are written as decimal numbers.

```bash
printf '%s' "$server" | openssl dgst -sha256
printf '%s' "$client:$nonce" | openssl dgst -sha256 -hmac "$server"
```

```python
import hashlib, hmac

def mac(key, message):
    return hmac.new(key.encode(), message.encode(), hashlib.sha256)

def draws(server, client, nonce):
    seed, n = mac(server, f'{client}:{nonce}').hexdigest(), 0

    while True:
        block = mac(seed, str(n)).digest()
        n += 1

        for i in range(0, 32, 4):
            yield int.from_bytes(block[i:i + 4], 'big') / 2**32
```

How each function uses its draws (`r`), with `floor` rounding down:

| Function | Result |
|---|---|
| `alphanumeric` | Character `floor(r * 62)` of `0-9A-Za-z`, one draw per character |
| `between` | `a = floor(r1 * n)`, `b = floor(r2 * (n - 1))`, plus 1 if `b >= a` |
| `coinflip` | `r < 0.5` |
| `exponential` | `-ln(r) / lambda`, skipping draws of 0 |
| `gaussian` | `mean + stddev * sqrt(-2 * ln(r1)) * cos(2 * PI * r2)`, replacing `r1` with the next draw while it is 0 |
| `groups` | `shuffle`, then cut into groups of `ceil(n / total)` |
| `hex` | The blocks themselves as hex |
| `item` | First item, in Map order, where `r * total weight` is below the running total of weights |
| `pick` | Item `floor(r * n)`, one draw per item |
| `range` | `r * (max - min) + min`, for integers `min + floor(r * (max - min + 1))` |
| `roll` | `r < numerator / denominator` |
| `sample` | For `i` = 0 up to `count - 1`: swap items `i` and `i + floor(r * (n - i))`, then take the first `count` |
| `shuffle` | For `i` = `n - 1` down to 1: swap items `i` and `floor(r * (i + 1))` |

`exponential` and `gaussian` depend on the platform's `log` and `cos`, their last digits can differ between languages and browsers.

A draw has 32 bits, so an integer `range` wider than 2^32 cannot return every value.

---

## Testing

```bash
pnpm test
```

141 tests across 19 files covering all modules — determinism, error paths, edge cases, and statistical validation.
