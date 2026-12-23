const HEX = '0123456789abcdef';

const INITIAL = new Int32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
]);

const ROUNDS = new Int32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

const SCHEDULE = new Int32Array(64);


let encoder = new TextEncoder();


// Mixes the block in the first 16 words of SCHEDULE into 'state'
function compress(state: Int32Array) {
    let a = state[0],
        b = state[1],
        c = state[2],
        d = state[3],
        e = state[4],
        f = state[5],
        g = state[6],
        h = state[7];

    for (let i = 0; i < 64; i++) {
        if (i > 15) {
            let x = SCHEDULE[i - 15],
                y = SCHEDULE[i - 2];

            SCHEDULE[i] = SCHEDULE[i - 16] + SCHEDULE[i - 7] +
                ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) +
                ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10));
        }

        let t1 = h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) +
                ((e & f) ^ (~e & g)) + ROUNDS[i] + SCHEDULE[i] | 0,
            t2 = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) +
                ((a & b) ^ (a & c) ^ (b & c)) | 0;

        h = g;
        g = f;
        f = e;
        e = d + t1 | 0;
        d = c;
        c = b;
        b = a;
        a = t1 + t2 | 0;
    }

    state[0] += a;
    state[1] += b;
    state[2] += c;
    state[3] += d;
    state[4] += e;
    state[5] += f;
    state[6] += g;
    state[7] += h;
}

// Hashes 'bytes' on top of 'state', 'prefix' is the number of bytes already mixed into it
function digest(bytes: Uint8Array, state: Int32Array, prefix: number): Int32Array {
    let bits = (prefix + bytes.length) * 8,
        length = bytes.length,
        // Padding needs 9 bytes: the 0x80 marker and a 64 bit length
        end = ((length + 8 >>> 6) + 1) * 64;

    state = state.slice();

    for (let offset = 0; offset < end; offset += 64) {
        SCHEDULE.fill(0, 0, 16);

        for (let i = offset, n = Math.min(offset + 64, length); i < n; i++) {
            SCHEDULE[i - offset >>> 2] |= bytes[i] << 24 - (i & 3) * 8;
        }

        if (length >= offset && length < offset + 64) {
            SCHEDULE[length - offset >>> 2] |= 0x80 << 24 - (length & 3) * 8;
        }

        if (offset + 64 === end) {
            SCHEDULE[14] = bits / 0x100000000;
            SCHEDULE[15] = bits;
        }

        compress(state);
    }

    return state;
}

// State after mixing in the 64 byte key block xor 'pad'
function keyed(key: Uint8Array, pad: number): Int32Array {
    let state = INITIAL.slice();

    for (let i = 0; i < 16; i++) {
        let j = i * 4;

        // Bytes past the end of the key are undefined, which counts as 0
        SCHEDULE[i] = (key[j] << 24 | key[j + 1] << 16 | key[j + 2] << 8 | key[j + 3]) ^ pad;
    }

    compress(state);

    return state;
}

function toBytes(words: Int32Array): Uint8Array {
    let bytes = new Uint8Array(32);

    for (let i = 0; i < 32; i++) {
        bytes[i] = words[i >>> 2] >>> 24 - (i & 3) * 8;
    }

    return bytes;
}


const hash = (value: string): Int32Array => {
    return digest(encoder.encode(value), INITIAL, 0);
};

// HMAC-SHA256 with a reusable key
// - https://www.rfc-editor.org/rfc/rfc2104
const hmac = (key: string): (message: string) => Int32Array => {
    let bytes: Uint8Array = encoder.encode(key);

    if (bytes.length > 64) {
        bytes = toBytes(digest(bytes, INITIAL, 0));
    }

    let inner = keyed(bytes, 0x36363636),
        outer = keyed(bytes, 0x5c5c5c5c);

    return (message) => digest(toBytes(digest(encoder.encode(message), inner, 64)), outer, 64);
};

const toHex = (bytes: Uint8Array): string => {
    let result = '';

    for (let i = 0, n = bytes.length; i < n; i++) {
        result += HEX[bytes[i] >>> 4] + HEX[bytes[i] & 15];
    }

    return result;
};


export { hash, hmac, toBytes, toHex };
