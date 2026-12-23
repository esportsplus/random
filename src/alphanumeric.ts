import { source } from './rng';


const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';


export default (length: number, seed?: string) => {
    if (length <= 0) {
        throw new Error('@esportsplus/random: length must be positive');
    }

    let n = CHARS.length,
        random = source(seed),
        result = '';

    for (let i = 0; i < length; i++) {
        result += CHARS[(random() * n) >>> 0];
    }

    return result;
};
