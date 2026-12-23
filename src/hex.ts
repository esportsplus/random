import { RANGE, source } from './rng';


const CHARS = '0123456789abcdef';


export default (length: number, seed?: string) => {
    if (length <= 0) {
        throw new Error('@esportsplus/random: length must be positive');
    }

    let random = source(seed),
        result = '',
        value = 0;

    for (let i = 0; i < length; i++) {
        // Every draw holds 32 bits, enough for 8 characters
        if ((i & 7) === 0) {
            value = random() * RANGE;
        }

        result += CHARS[value >>> 28];
        value <<= 4;
    }

    return result;
};
