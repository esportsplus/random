import { hash, hmac, toBytes, toHex } from './sha256';


const POOL_SIZE = 1024;

const POOL = new Uint32Array(POOL_SIZE);

// Number of values a uint32 can hold, dividing by it keeps every draw below 1
const RANGE = 0x100000000;

const RNG_BUFFER = new Uint32Array(1);

const SEED_BUFFER = new Uint8Array(32);


let index = POOL_SIZE,
    native: Crypto['getRandomValues'] | undefined;


function direct(): number {
    return crypto.getRandomValues(RNG_BUFFER)[0] / RANGE;
}

function pooled(): number {
    if (index === POOL_SIZE) {
        crypto.getRandomValues(POOL);
        index = 0;
    }

    let value = POOL[index];

    // Past output must not be recoverable from memory
    POOL[index++] = 0;

    return value / RANGE;
}

// Block n is HMAC-SHA256(seed, n) for n = 0, 1, 2..., each block holds 8 big endian uint32 draws
// - Published contract, users verify results with it. Changing it breaks every published seed
function seeded(seed: string): () => number {
    let block = 0,
        position = 8,
        sign = hmac(seed),
        words: Int32Array;

    return () => {
        if (position === 8) {
            words = sign(String(block++));
            position = 0;
        }

        return (words[position++] >>> 0) / RANGE;
    };
}

// Resolves the generator once per call so draws within a call advance the same sequence
function source(seed?: string): () => number {
    if (seed) {
        return seeded(seed);
    }

    // Resolved on first use, touching 'crypto' during import costs milliseconds in Node
    // oxlint-disable-next-line typescript/unbound-method -- only its identity is compared, it is never called
    native ??= typeof Crypto === 'undefined' ? undefined : Crypto.prototype.getRandomValues;

    // Stubs and polyfills are called once per draw, they may not fill (or expect) a pool
    return crypto.getRandomValues === native ? pooled : direct;
}


function rng(seed?: string): number {
    return source(seed)();
}

// Seed for one provably fair outcome: HMAC-SHA256(server, 'client:nonce')
rng.combine = (server: string, client: string, nonce: number): string => {
    if (!server || !client) {
        throw new Error('@esportsplus/random: server and client seeds cannot be empty');
    }

    if (!Number.isSafeInteger(nonce) || nonce < 0) {
        throw new Error('@esportsplus/random: nonce must be a non-negative integer');
    }

    return toHex(toBytes(hmac(server)(`${client}:${nonce}`)));
};

// SHA-256 of the server seed, published before the outcome so the seed cannot be swapped afterwards
rng.commit = (server: string): string => {
    if (!server) {
        throw new Error('@esportsplus/random: server seed cannot be empty');
    }

    return toHex(toBytes(hash(server)));
};

rng.seed = (): string => {
    let seed = toHex(crypto.getRandomValues(SEED_BUFFER));

    // Seeds can be long lived secrets
    SEED_BUFFER.fill(0);

    return seed;
};


export { RANGE, rng, source };
