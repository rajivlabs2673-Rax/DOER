/**
 * Claude reads your plan: sends what you said to the plan-voice Edge Function
 * (supabase/functions/plan-voice in DOER-Extension), which asks Claude for clean to-dos.
 * Needs a signed-in account and internet. When it can't run, SmartPlan falls back to
 * the offline reader in lib/smartPlan.ts.
 */
import { sb } from './sync';

/** steps: sub-to-dos, e.g. "AI project" → "Print name page". Usually empty. */
export type AiTask = { day: string; text: string; note: string; steps: string[] };

/** Why Claude couldn't plan, in words for the user. null = just use the offline reader quietly. */
export class PlanAIError extends Error {
  constructor(
    message: string,
    readonly quiet = false,
  ) {
    super(message);
  }
}

const MESSAGES: Record<string, string> = {
  no_api_key: 'Claude isn’t set up yet, so DOER read it on the phone.',
  bad_api_key: 'Claude’s key isn’t working, so DOER read it on the phone.',
  busy: 'Claude is busy right now, so DOER read it on the phone.',
  refused: 'Claude couldn’t plan that, so DOER read it on the phone.',
  daily_limit: 'You’ve used today’s 15 Claude plans, so DOER read it on the phone. More tomorrow.',
};

/** recent: your latest to-dos, so Claude gets names right and groups the way you do. */
export async function planWithClaude(text: string, today: string, recent: string[] = []): Promise<AiTask[]> {
  const { data: s } = await sb().auth.getSession(); // refreshes an expired sign-in
  if (!s.session) throw new PlanAIError('not signed in', true);

  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new PlanAIError('Claude took too long, so DOER read it on the phone.')), 25000),
  );
  const call = sb().functions.invoke<{ tasks?: AiTask[]; error?: string }>('plan-voice', {
    body: { text, today, recent: recent.slice(0, 40) },
  });
  const { data, error } = await Promise.race([call, timeout]);

  if (error) {
    let code = '';
    const ctx = (error as { context?: Response }).context;
    try {
      code = ctx ? ((await ctx.json()) as { error?: string }).error ?? '' : '';
    } catch {
      // not JSON
    }
    if (code === 'not_signed_in') throw new PlanAIError(code, true);
    throw new PlanAIError(MESSAGES[code] ?? 'Couldn’t reach Claude, so DOER read it on the phone.');
  }
  return (data?.tasks ?? [])
    .filter((t) => t && typeof t.text === 'string' && typeof t.day === 'string')
    .map((t) => ({
      ...t,
      note: typeof t.note === 'string' ? t.note : '',
      steps: Array.isArray(t.steps) ? t.steps.filter((x) => typeof x === 'string') : [],
    }));
}
