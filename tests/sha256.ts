import { createHash, createHmac } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { hash, hmac, toBytes, toHex } from '~/sha256';


let hex = (words: Int32Array) => toHex(toBytes(words)),
    // 1, 2, 3 and 4 byte characters and a lone surrogate
    values = ['a', '\u00e9', '\u6f22', '\ud83d\ude00', '\ud800', '\u0000'].flatMap((character) => {
        return Array.from({ length: 140 }, (_, i) => 'x'.repeat(i % 7) + character.repeat(i));
    });


describe('sha256', () => {
    it('matches the published test vectors', () => {
        expect(hex(hash(''))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
        expect(hex(hash('abc'))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
        expect(hex(hmac('Jefe')('what do ya want for nothing?'))).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
    });

    it('matches node:crypto across block boundaries', () => {
        for (let value of values) {
            expect(hex(hash(value))).toBe(createHash('sha256').update(value).digest('hex'));
            expect(hex(hmac(value)('message'))).toBe(createHmac('sha256', value).update('message').digest('hex'));
            expect(hex(hmac('key')(value))).toBe(createHmac('sha256', 'key').update(value).digest('hex'));
        }
    });

    it('reuses a key without carrying state over', () => {
        let sign = hmac('key'),
            first = hex(sign('a'));

        sign('b');
        hash('c');

        expect(hex(sign('a'))).toBe(first);
    });
});
