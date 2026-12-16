const MAWUI = (() => {
  const qualities = ['auto', 'high', 'medium', 'low'];
  const onboardingSteps = ['move', 'devour', 'chain', 'draft', 'active'];

  function mergeSettings(saved, changes) {
    const { quality, webgl, damageNumbers, musicVolume, sfxVolume } = { ...saved, ...changes };
    const volume = n => Number.isFinite(n) ? Math.round(Math.max(0, Math.min(100, n))) : 100;
    return {
      quality: qualities.includes(quality) ? quality : 'auto',
      webgl: webgl !== false,
      damageNumbers: typeof damageNumbers === 'boolean' ? damageNumbers : true,
      musicVolume: volume(musicVolume),
      sfxVolume: volume(sfxVolume)
    };
  }

  function mergeOnboarding(saved, updates) {
    const prior = Array.isArray(saved?.seen) ? saved.seen : [];
    const added = Array.isArray(updates?.seen) ? updates.seen : [];
    const seen = onboardingSteps.filter(step => prior.includes(step) || added.includes(step));
    return { started: saved?.started === true || updates?.started === true || seen.length > 0, seen };
  }

  function nextOnboardingHint(seen, { phase, devoured, chain, leveled, activeReady }) {
    const next = onboardingSteps.find(step => !seen.includes(step));
    if (phase === 'draft') return next === 'draft' && leveled ? next : null;
    if (phase !== 'running') return null;
    const ready = { move: true, devour: devoured, chain, draft: leveled, active: activeReady };
    return ready[next] ? next : null;
  }

  function bestRecord(previous, achieved) {
    return {
      bestTime: Math.max(previous.bestTime, achieved.bestTime),
      bestKills: Math.max(previous.bestKills, achieved.bestKills),
      bestLevel: Math.max(previous.bestLevel, achieved.bestLevel)
    };
  }

  function summarizeRun(run, record) {
    const time = run.elapsedSeconds;
    const achieved = { bestTime: time, bestKills: run.kills, bestLevel: run.level };
    const { bestTime, bestKills, bestLevel } = record;
    const previous = { bestTime, bestKills, bestLevel };
    return {
      time, phase: run.phase, modeId: run.modeId, overrun: run.overrun, level: run.level, kills: run.kills,
      defeatCause: run.defeatCause, starbursts: run.starbursts,
      collapses: run.collapses, bossKills: run.bossKills, eliteKills: run.eliteKills, bestVolley: run.bestVolley, relays: run.relays, ...run.metrics,
      previous, best: bestRecord(previous, achieved),
      rewards: {
        mass: run.massReward(), time: 2 * Math.floor(time / 60),
        bosses: 5 * run.bossKills, bounty: run.bountyDM,
        ...(run.overrun ? { overrun: run.overrunDM } : {}), total: run.reward()
      },
      build: {
        coreId: run.coreId, mod:run.mod, pathPoints: { ...run.pathPoints }, awakened:run.awakened,
        guardPath: run.guardPath, attuned: run.attuned, training: run.training,
        secondPath:run.secondPath, finisher:run.finisher, finishes:run.finishes,
        finishCharge:run.finishCharge, imprint:run.imprint ? {...run.imprint} : null,
        weapons: run.weapons.map(({ id, level, evolved }) => ({ id, level, evolved })),
        passives: { ...run.passives }, synergies: [...run.synergies], mutations: [...run.mutations]
      }
    };
  }

  return { qualities, mergeSettings, mergeOnboarding, nextOnboardingHint, bestRecord, summarizeRun };
})();
if (typeof module !== 'undefined') module.exports = MAWUI;
