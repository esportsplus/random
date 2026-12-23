import { source } from './rng';


// Inverse transform sampling
// - https://en.wikipedia.org/wiki/Inverse_transform_sampling
export default (lambda: number, seed?: string) => {
    if (lambda <= 0) {
        throw new Error('@esportsplus/random: lambda must be positive');
    }

    let random = source(seed),
        u = random();

    // Avoid log(0)
    while (u === 0) {
        u = random();
    }

    return -Math.log(u) / lambda;
};
