import { rng } from './rng';


export default (min: number, max: number, integer = false, seed?: string) => {
    if (min > max) {
        throw new Error('@esportsplus/random: min cannot be greater than max');
    }

    if (!integer) {
        return rng(seed) * (max - min) + min;
    }

    min = Math.ceil(min);
    max = Math.floor(max);

    if (min > max) {
        throw new Error('@esportsplus/random: no integer between min and max');
    }

    // Adding min before rounding down could round large values up past max
    return Math.floor(rng(seed) * (max - min + 1)) + min;
};
