import type { TestContext } from 'node:test';

export type MilestoneId = 'M1' | 'M2' | 'M3' | 'M4';
export type TestTier = 1 | 2 | 3 | 4;

export function isMilestoneEnforced(milestone: MilestoneId): boolean {
  if (process.env.E2E_ENFORCE_CONTRACTS === '1') return true;
  return process.env[`E2E_ENFORCE_${milestone}`] === '1';
}

export function isTierEnabled(tier: TestTier): boolean {
  const raw = process.env.E2E_TIER;
  if (!raw || raw.trim() === '') return true;
  return Number(raw.trim()) === tier;
}

export function isLiveAiEnabled(): boolean {
  return process.env.E2E_LIVE_AI === '1';
}

export function checkTierOrSkip(t: TestContext, tier: TestTier): boolean {
  if (!isTierEnabled(tier)) {
    t.skip(`Filtered out by E2E_TIER=${process.env.E2E_TIER} (test is Tier ${tier})`);
    return false;
  }
  return true;
}

export function requireMilestoneOrSkip(
  t: TestContext,
  milestone: MilestoneId,
  tier?: TestTier
): boolean {
  if (tier !== undefined && !checkTierOrSkip(t, tier)) {
    return false;
  }
  if (!isMilestoneEnforced(milestone)) {
    t.skip(
      `Awaiting ${milestone} implementation (run with E2E_ENFORCE_${milestone}=1 or E2E_ENFORCE_CONTRACTS=1 to enforce)`
    );
    return false;
  }
  return true;
}

export function requireLiveAiOrSkip(t: TestContext, tier?: TestTier): boolean {
  if (tier !== undefined && !checkTierOrSkip(t, tier)) {
    return false;
  }
  if (!isLiveAiEnabled()) {
    t.skip('Live Gemini/Google TTS check skipped in offline mode (set E2E_LIVE_AI=1 to enable)');
    return false;
  }
  return true;
}
