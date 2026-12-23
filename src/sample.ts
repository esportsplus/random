import { source } from './rng';


// Above this many items per pick tracking swaps in a map is cheaper than copying the items
const SPARSE_RATIO = 256;


// Fisher-Yates shuffle stopped after 'count' items
function partial<T>(items: T[], count: number, random: () => number): T[] {
    let copy = [...items],
        index: number,
        n = copy.length,
        value: T;

    for (let i = 0; i < count; i++) {
        index = i + ((random() * (n - i)) >>> 0);
        value = copy[index];

        copy[index] = copy[i];
        copy[i] = value;
    }

    return copy.slice(0, count);
}

// Same result as partial, swapped positions are tracked instead of copying the items
function sparse<T>(items: T[], count: number, random: () => number): T[] {
    let index: number,
        n = items.length,
        result: T[] = [],
        swaps = new Map<number, number>();

    for (let i = 0; i < count; i++) {
        index = i + ((random() * (n - i)) >>> 0);

        result.push(items[swaps.get(index) ?? index]);
        swaps.set(index, swaps.get(i) ?? i);
    }

    return result;
}


export default <T>(items: T[], count: number, seed?: string): T[] => {
    let n = items.length;

    if (n === 0) {
        throw new Error('@esportsplus/random: items cannot be empty');
    }

    if (count <= 0) {
        throw new Error('@esportsplus/random: count must be positive');
    }

    if (count > n) {
        throw new Error('@esportsplus/random: count cannot exceed items length');
    }

    count = count >>> 0;

    return (n > count * SPARSE_RATIO ? sparse : partial)(items, count, source(seed));
};
