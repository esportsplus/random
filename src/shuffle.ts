import { source } from './rng';


// Fisher-Yates shuffle
// - https://wikipedia.org/wiki/Fisher-Yates_shuffle
export default <T>(values: T[], seed?: string): T[] => {
    if (values.length < 2) {
        return values;
    }

    let index: number,
        n = values.length,
        random = source(seed),
        value: T;

    while (--n > 0) {
        index = (random() * (n + 1)) >>> 0;
        value = values[index];

        values[index] = values[n];
        values[n] = value;
    }

    return values;
};