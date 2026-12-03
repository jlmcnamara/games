// Game Studio Toolkit, target runs v1. Bundle this block inline for standalone games.
// Each round names a target with inclusive rectangular bounds in the game's world units.
// Call settle once with the completed round index and the actual legal landing, or null.
const ArcadeTargetRun = (() => {
  function makeRandom(key) {
    let seed = 2166136261;
    for (const letter of key) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function course(key, targets, laps) {
    const random = makeRandom(key);
    const rounds = [];
    for (let lap = 0; lap < laps; lap++) {
      const order = [...targets];
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      for (const target of order) rounds.push({ target, feed: random() * 2 - 1, seed: Math.floor(random() * 0x7fffffff) });
    }
    return rounds;
  }

  function start(rounds) {
    return { rounds, results: [], points: 0, streak: 0, longest: 0, stamps: new Set() };
  }

  function settle(run, index, landing) {
    if (index !== run.results.length || !run.rounds[index]) return null;
    const { target } = run.rounds[index];
    const dx = landing ? Math.abs(landing.x - target.x) / target.halfWidth : Infinity;
    const dz = landing ? Math.abs(landing.z - target.z) / target.halfDepth : Infinity;
    const accuracy = Math.max(dx, dz);
    const landed = accuracy <= 1;
    const center = accuracy <= 0.45;
    run.streak = landed ? run.streak + 1 : 0;
    run.longest = Math.max(run.longest, run.streak);
    const multiplier = Math.min(3, run.streak);
    const points = landed ? (center ? 150 : 100) * multiplier : 0;
    const result = { id: target.id, landed, center, multiplier, points };
    if (landed) run.stamps.add(target.id);
    run.points += points;
    run.results.push(result);
    return result;
  }

  return { course, start, settle };
})();

export { ArcadeTargetRun };
