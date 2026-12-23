import { createHash, createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { exponential, gaussian, hex, rng } from '~/index';


describe('provably fair', () => {
    describe('rng.commit', () => {
        it('is the SHA-256 of the server seed', () => {
            let server = rng.seed();

            expect(rng.commit('server')).toBe('b3eacd33433b31b5252351032c9b3e7a2e7aa7738d5decdf0dd6c62680853c06');
            expect(rng.commit(server)).toBe(createHash('sha256').update(server).digest('hex'));
        });

        it('throws without a server seed', () => {
            expect(() => rng.commit('')).toThrow('@esportsplus/random: server seed cannot be empty');
        });
    });

    describe('rng.combine', () => {
        it('is the HMAC-SHA256 of the client seed and nonce', () => {
            expect(rng.combine('server', 'client', 0)).toBe('7e1afbb70d2faa4ec781bb91d88f04d762682e40367d61703826e4218ea60e77');
            expect(rng.combine('server', 'a:b', 7)).toBe('956333198a0f30e00e809099e43139cf589c1ac5d83b8f4e2fd757810c7fb8f4');
        });

        it('changes with every input', () => {
            let seeds = [
                    rng.combine('server', 'client', 1),
                    rng.combine('server', 'client', 11),
                    rng.combine('server', 'client:1', 1),
                    rng.combine('server', 'client2', 1),
                    rng.combine('server2', 'client', 1)
                ];

            expect(new Set(seeds).size).toBe(seeds.length);
        });

        it('throws on empty seeds', () => {
            expect(() => rng.combine('', 'client', 0)).toThrow('@esportsplus/random: server and client seeds cannot be empty');
            expect(() => rng.combine('server', '', 0)).toThrow('@esportsplus/random: server and client seeds cannot be empty');
        });

        it('throws on nonces that are not unique integers', () => {
            for (let nonce of [-1, 0.5, NaN, Infinity, 2 ** 53]) {
                expect(() => rng.combine('server', 'client', nonce)).toThrow('@esportsplus/random: nonce must be a non-negative integer');
            }
        });
    });

    it('hex exposes the raw blocks of a seed', () => {
        let expected = [0, 1, 2].map((block) => createHmac('sha256', 'seed').update(`${block}`).digest('hex')).join('');

        expect(hex(192, 'seed')).toBe(expected);
    });

    it('returns for seeds that used to loop forever', () => {
        expect(exponential(1, 'b12r3s-01')).toBeGreaterThan(0);
        expect(Number.isFinite(gaussian(1, 1, 'b12r3s-01'))).toBe(true);
    });
});
