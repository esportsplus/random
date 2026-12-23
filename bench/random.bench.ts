import { alphanumeric, gaussian, groups, hex, pick, range, rng, sample, shuffle } from '../src/index';
import { test } from 'vitest';


let deck = Array.from({ length: 52 }, (_, i) => i),
    items = Array.from({ length: 1000 }, (_, i) => i),
    seed = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';


test('draw', async ({ bench }) => {
    await bench.compare(
        bench('rng', () => {
            rng();
        }),
        bench('rng seeded', () => {
            rng(seed);
        }),
        bench('rng.seed', () => {
            rng.seed();
        }),
        bench('range', () => {
            range(1, 100, true);
        }),
        bench('gaussian', () => {
            gaussian(100, 15);
        })
    );
});

test('strings', async ({ bench }) => {
    await bench.compare(
        bench('alphanumeric 16', () => {
            alphanumeric(16);
        }),
        bench('alphanumeric 16 seeded', () => {
            alphanumeric(16, seed);
        }),
        bench('hex 64', () => {
            hex(64);
        })
    );
});

test('arrays', async ({ bench }) => {
    await bench.compare(
        bench('shuffle 52', () => {
            shuffle(deck);
        }),
        bench('shuffle 52 seeded', () => {
            shuffle(deck, seed);
        }),
        bench('groups 52 into 4', () => {
            groups(deck, 4);
        }),
        bench('pick 3 of 52', () => {
            pick(deck, 3);
        }),
        bench('sample 5 of 52', () => {
            sample(deck, 5);
        }),
        bench('sample 3 of 1000', () => {
            sample(items, 3);
        })
    );
});
