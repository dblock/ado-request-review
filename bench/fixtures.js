const FIRST = ["Ana", "Ben", "Chloe", "Dana", "Émile", "Farah", "Goran", "Hana", "Ivo", "Jun", "Kirra", "Lior"];
const LAST = ["Ruiz", "Okafor", "Tan", "van der Berg", "Lefèvre", "Haddad", "Petrović", "Sato", "Novák", "Park", "O'Neil", "Katz"];
// Most reviewers have voted or not; a few are teams.
const VOTES = [10, 10, 10, 5, 0, 0, 0, -5, -10];

/**
 * Creates a seeded random number generator (mulberry32), so every run sees the same input.
 *
 * @param {number} seed The seed.
 * @returns {() => number} A function that returns the next number, from 0 up to 1.
 */
export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Creates an active pull request as the Azure DevOps REST API returns it.
 *
 * @param {number} count How many reviewers it has.
 * @param {number} [seed] The seed for names and votes.
 * @returns {{ status: string, reviewers: Array<{ id: string, displayName: string, vote: number, isContainer?: boolean }> }}
 */
export function pullRequest(count, seed = 1) {
  const next = random(seed);
  const pick = (values) => values[Math.floor(next() * values.length)];
  const reviewers = Array.from({ length: count }, (_, index) => {
    const id = `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
    if (next() < 0.1) return { id, displayName: `[${pick(LAST)}]\\Team ${index}`, vote: pick(VOTES), isContainer: true };
    return { id, displayName: `${pick(FIRST)} ${pick(LAST)}`, vote: pick(VOTES) };
  });
  return { status: "active", reviewers };
}
