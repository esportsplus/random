import { describe, expect, it } from 'vitest';

import { alphanumeric, between, gaussian, groups, hex, pick, rng, sample, shuffle } from '~/index';


// Chi-square critical value for p = 1e-9 (Wilson-Hilferty), a correct generator fails once in a billion runs
function critical(df: number) {
    let k = 2 / (9 * df);

    return df * (1 - k + 5.9978 * Math.sqrt(k)) ** 3;
}

function uniform(counts: Map<unknown, number>, cells: number, total: number) {
    let chi = 0,
        expected = total / cells;

    expect(counts.size).toBe(cells);

    for (let count of counts.values()) {
        chi += (count - expected) ** 2 / expected;
    }

    expect(chi).toBeLessThan(critical(cells - 1));
}

function tally(total: number, fn: () => unknown) {
    let counts = new Map<unknown, number>();

    for (let i = 0; i < total; i++) {
        let key = fn();

        counts.set(key, (counts.get(key) || 0) + 1);
    }

    return counts;
}


describe('distribution', () => {
    it('rng is uniform', () => {
        uniform(tally(200000, () => (rng() * 100) >>> 0), 100, 200000);
    });

    it('hex and alphanumeric characters are uniform', () => {
        let a = alphanumeric(124000),
            h = hex(64000),
            i = 0,
            j = 0;

        uniform(tally(124000, () => a[i++]), 62, 124000);
        uniform(tally(64000, () => h[j++]), 16, 64000);
    });

    it('pick is uniform', () => {
        let picked = pick([1, 2, 3, 4, 5, 6, 7], 70000),
            i = 0;

        uniform(tally(70000, () => picked[i++]), 7, 70000);
    });

    it('shuffle reaches every permutation equally', () => {
        uniform(tally(48000, () => shuffle([1, 2, 3, 4]).join()), 24, 48000);
    });

    it('sample reaches every ordered subset equally', () => {
        uniform(tally(60000, () => sample([1, 2, 3, 4, 5], 3).join()), 60, 60000);
        uniform(tally(48000, () => sample([1, 2, 3, 4], 4).join()), 24, 48000);
    });

    it('sample of a large array is uniform in every position', () => {
        let items = Array.from({ length: 1000 }, (_, i) => i),
            positions: number[][] = [[], [], []];

        for (let i = 0; i < 50000; i++) {
            let result = sample(items, 3);

            expect(new Set(result).size).toBe(3);

            for (let j = 0; j < 3; j++) {
                positions[j].push(result[j]);
            }
        }

        for (let values of positions) {
            let i = 0;

            uniform(tally(50000, () => (values[i++] / 10) >>> 0), 100, 50000);
        }
    });
});


// Consecutive nonces of one game, the way published results are produced
describe('seeded distribution', () => {
    let nonce = 0,
        seed = () => rng.combine('server', 'client', nonce++);

    it('rng is uniform', () => {
        uniform(tally(50000, () => (rng(seed()) * 100) >>> 0), 100, 50000);
    });

    it('draws within a call are independent', () => {
        uniform(tally(51200, () => hex(2, seed())), 256, 51200);
        uniform(tally(40000, () => pick([1, 2, 3, 4, 5], 2, seed()).join()), 25, 40000);
    });

    it('characters are uniform across blocks', () => {
        let a = alphanumeric(62000, seed()),
            i = 0;

        uniform(tally(62000, () => a[i++]), 62, 62000);
    });

    it('between, groups, sample and shuffle reach every outcome equally', () => {
        uniform(tally(24000, () => between([1, 2, 3, 4], seed()).join()), 12, 24000);
        uniform(tally(24000, () => groups([1, 2, 3, 4], 2, seed()).join()), 24, 24000);
        uniform(tally(30000, () => sample([1, 2, 3, 4, 5], 3, seed()).join()), 60, 30000);
        uniform(tally(48000, () => shuffle([1, 2, 3, 4, 5], seed()).join()), 120, 48000);
    });

    it('gaussian has the requested mean and deviation', () => {
        let n = 50000,
            sum = 0,
            squares = 0;

        for (let i = 0; i < n; i++) {
            let value = gaussian(0, 1, seed());

            sum += value;
            squares += value * value;
        }

        // 6 standard errors
        expect(Math.abs(sum / n)).toBeLessThan(6 / Math.sqrt(n));
        expect(Math.abs(squares / n - 1)).toBeLessThan(6 * Math.sqrt(2 / n));
    });
});


describe('sample', () => {
    // 3 of 1000 uses the sparse path, 4 of 1000 the copying path
    it('returns the same items on both paths', () => {
        let items = Array.from({ length: 1000 }, (_, i) => i);

        for (let i = 0; i < 1000; i++) {
            expect(sample(items, 3, `${i}`)).toEqual(sample(items, 4, `${i}`).slice(0, 3));
        }
    });

    // 1000 items use the sparse path for small counts and the copying path for large ones
    for (let count of [1, 3, 4, 500, 1000]) {
        it(`does not mutate the input and has no duplicates for ${count} of 1000`, () => {
            let items = Array.from({ length: 1000 }, (_, i) => i),
                result = sample(items, count);

            expect(items).toEqual(Array.from({ length: 1000 }, (_, i) => i));
            expect(result).toHaveLength(count);
            expect(new Set(result).size).toBe(count);
            expect(result.every((value) => items[value] === value)).toBe(true);
        });
    }

    it('returns holes as undefined', () => {
        for (let length of [3, 1000]) {
            let result = sample(new Array(length), 2);

            expect(result).toStrictEqual([undefined, undefined]);
            expect(0 in result && 1 in result).toBe(true);
        }
    });

    it('truncates fractional counts', () => {
        for (let length of [5, 1000]) {
            let items = Array.from({ length }, (_, i) => i);

            expect(sample(items, 0.5)).toEqual([]);
            expect(sample(items, 2.9)).toHaveLength(2);
            expect(sample(items, NaN)).toEqual([]);
        }
    });
});
