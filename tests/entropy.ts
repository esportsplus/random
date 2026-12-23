import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';


const MAX = 0xFFFFFFFF;

const POOL_SIZE = 1024;

const RANGE = 0x100000000;


type Library = typeof import('~/index');


let native = Crypto.prototype.getRandomValues;


// Fresh module state, the pool is module level
async function load(): Promise<Library> {
    vi.resetModules();

    return import('~/index');
}

// Deterministic uint32 stream
function stream(seed: number) {
    return () => {
        seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9E3779B9) >>> 0;

        return seed;
    };
}


describe('entropy', () => {
    let library: Library;

    beforeEach(async () => {
        library = await load();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
        Crypto.prototype.getRandomValues = native;
    });

    describe('import', () => {
        it('does not read random values', async () => {
            let calls = 0;

            Crypto.prototype.getRandomValues = function (array) {
                calls++;
                return native.call(this, array) as typeof array;
            };

            library = await load();
            library.shuffle([1, 2, 3], 'seed');

            expect(calls).toBe(0);
        });
    });

    describe('pool', () => {
        let filled: Uint32Array[],
            next: () => number;

        beforeEach(() => {
            filled = [];
            next = stream(1);

            Crypto.prototype.getRandomValues = function (array) {
                let values = array as unknown as Uint32Array;

                for (let i = 0, n = values.length; i < n; i++) {
                    values[i] = next();
                }

                filled.push(values);

                return array;
            };
        });

        it('returns every value once and in order across refills', () => {
            let expected = stream(1);

            for (let i = 0, n = POOL_SIZE * 2 + 1; i < n; i++) {
                expect(library.rng()).toBe(expected() / RANGE);
            }

            expect(filled).toHaveLength(3);
        });

        it('clears values once they are used', () => {
            for (let i = 0; i < 10; i++) {
                library.rng();
            }

            expect([...filled[0].subarray(0, 10)]).toEqual(new Array(10).fill(0));
            expect(filled[0].subarray(10).some((value) => value !== 0)).toBe(true);
        });

        it('retries after a failed refill instead of returning cleared values', () => {
            let working = Crypto.prototype.getRandomValues,
                expected = stream(1),
                fail = false;

            Crypto.prototype.getRandomValues = function (array) {
                if (fail) {
                    throw new Error('entropy unavailable');
                }

                return working.call(this, array) as typeof array;
            };

            for (let i = 0; i < POOL_SIZE; i++) {
                library.rng();
                expected();
            }

            fail = true;

            expect(() => library.rng()).toThrow('entropy unavailable');
            expect(() => library.hex(4)).toThrow('entropy unavailable');

            fail = false;

            expect(library.rng()).toBe(expected() / RANGE);
        });
    });

    describe('stubs', () => {
        function fake(value: number) {
            return (array: Uint32Array) => {
                expect(array).toHaveLength(1);
                array[0] = value;

                return array;
            };
        }

        it('uses a spy installed before the first draw', () => {
            let spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation(fake(7) as any);

            expect(library.rng()).toBe(7 / RANGE);
            expect(library.hex(9)).toBe('000000070');
            expect(spy).toHaveBeenCalledTimes(3);
        });

        it('uses a spy installed after the pool is filled, until it is restored', () => {
            library.rng();

            let spy = vi.spyOn(crypto, 'getRandomValues').mockImplementation(fake(MAX - 1) as any);

            expect(library.rng()).toBe((MAX - 1) / RANGE);
            expect(library.pick([1, 2, 3], 2)).toEqual([3, 3]);
            expect(library.sample([1, 2, 3], 2)).toEqual([3, 1]);

            let calls = spy.mock.calls.length;

            spy.mockRestore();
            library.rng();

            expect(spy.mock.calls.length).toBeLessThanOrEqual(calls);
            expect(new Set(Array.from({ length: 10 }, () => library.rng())).size).toBeGreaterThan(1);
        });

        it('uses a replaced global', () => {
            library.rng();
            vi.stubGlobal('crypto', { getRandomValues: fake(0) });

            expect(library.rng()).toBe(0);
            expect(library.alphanumeric(4)).toBe('0000');
        });

        it('stays in range for the largest draw', () => {
            vi.stubGlobal('crypto', { getRandomValues: fake(MAX) });

            expect(library.rng()).toBeLessThan(1);
            expect(library.alphanumeric(2)).toBe('zz');
            expect(library.between([1, 2, 3])).toEqual([3, 2]);
            expect(library.hex(2)).toBe('ff');
            expect(library.item(new Map([['a', 1], ['b', 2], ['none', 0]]))).toBe('b');
            expect(library.pick([1, 2, 3], 2)).toEqual([3, 3]);
            expect(library.range(1, 6, true)).toBe(6);
            expect(library.range(2 ** 52, 2 ** 52 + 9, true)).toBe(2 ** 52 + 9);
            expect(library.roll(1, 1)).toBe(true);
            expect(library.sample([1, 2, 3], 2)).toEqual([3, 1]);
            expect(library.shuffle([1, 2, 3])).toEqual([1, 2, 3]);
        });

        it('never selects what has no chance for the smallest draw', () => {
            vi.stubGlobal('crypto', { getRandomValues: fake(0) });

            expect(library.item(new Map([['none', 0], ['a', 1]]))).toBe('a');
            expect(library.range(1, 6, true)).toBe(1);
        });

        it('works without a Crypto constructor', () => {
            vi.stubGlobal('Crypto', undefined);
            vi.stubGlobal('crypto', { getRandomValues: fake(0) });

            expect(library.rng()).toBe(0);
            expect(library.coinflip()).toBe(true);
        });
    });

    describe('rng.seed', () => {
        it('does not keep the seed in memory', () => {
            let buffer: Uint8Array | undefined;

            vi.spyOn(crypto, 'getRandomValues').mockImplementation(((array: Uint8Array) => {
                buffer = array.fill(255);

                return array;
            }) as any);

            expect(library.rng.seed()).toBe('ff'.repeat(32));
            expect([...buffer!]).toEqual(new Array(32).fill(0));
        });

        it('encodes every byte value', () => {
            let offset = 0,
                result = '';

            vi.spyOn(crypto, 'getRandomValues').mockImplementation(((array: Uint8Array) => {
                expect(array).toHaveLength(32);

                for (let i = 0; i < 32; i++) {
                    array[i] = offset++;
                }

                return array;
            }) as any);

            for (let i = 0; i < 8; i++) {
                result += library.rng.seed();
            }

            expect(result).toBe(Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0')).join(''));
        });
    });
});
