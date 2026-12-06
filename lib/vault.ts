/**
 * Passcode vault: DOER keeps your Screen Time passcode so you don't know it.
 * It shows once while you set it up (10 minutes), then only 24 hours after you ask for it.
 * The server keeps the passcode and the clock (supabase/migrations/004_vault.sql in DOER-Extension),
 * so deleting the app or changing the phone's clock doesn't get it any sooner.
 */
import { sb } from './sync';

export type VaultStatus = {
  exists: boolean;
  /** Server time when this was read (ms). */
  now: number;
  /** The passcode can still be shown until then, right after setting up. */
  setupUntil: number | null;
  requestedAt: number | null;
  readyAt: number | null;
  code?: string;
  /** Phone clock minus server clock, so countdowns use the server's time. */
  skew: number;
};

type Raw = {
  exists: boolean;
  now: number;
  setup_until?: number | null;
  requested_at?: number | null;
  ready_at?: number | null;
  code?: string;
};

const MESSAGES: Record<string, string> = {
  not_signed_in: 'Sign in under Account first.',
  vault_closed: 'The passcode is still locked. Ask for it and wait 24 hours first.',
  not_ready: 'Not yet. The passcode shows 24 hours after you ask for it.',
  no_vault: 'There’s no passcode in the vault yet.',
};

async function call(fn: string, args?: Record<string, unknown>): Promise<VaultStatus> {
  const { data: s } = await sb().auth.getSession(); // refreshes an expired sign-in
  if (!s.session) throw new Error(MESSAGES.not_signed_in);
  const { data, error } = await sb().rpc(fn, args);
  if (error) {
    const key = Object.keys(MESSAGES).find((k) => error.message.includes(k));
    if (key) throw new Error(MESSAGES[key]);
    if (/abort|fetch|network|timeout/i.test(error.message)) throw new Error('Offline. Try again when you’re online.');
    throw new Error(error.message.slice(0, 160));
  }
  const r = (data ?? { exists: false, now: Date.now() }) as Raw;
  return {
    exists: r.exists,
    now: r.now,
    setupUntil: r.setup_until ?? null,
    requestedAt: r.requested_at ?? null,
    readyAt: r.ready_at ?? null,
    code: r.code,
    skew: Date.now() - r.now,
  };
}

export const vaultStatus = () => call('vault_status');
export const vaultRequest = () => call('vault_request');
export const vaultCancel = () => call('vault_cancel');
export const vaultReveal = () => call('vault_reveal');

/** Makes a new random passcode, saves it in the vault and returns it so it can be shown once. */
export async function vaultCreate() {
  const code = randomCode();
  const status = await call('vault_store', { new_code: code });
  return { ...status, code };
}

/** Four random digits, skipping ones that are easy to guess (1111, 1234, 2580, 19xx/20xx…). */
function randomCode(): string {
  const easy = /^(\d)\1{3}$|^(19|20)\d\d$/;
  const runs = ['0123456789', '9876543210', '2580', '0852', '1470', '3690'];
  for (;;) {
    const bytes = new Uint8Array(4);
    if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
    else for (let i = 0; i < 4; i++) bytes[i] = Math.floor(Math.random() * 256);
    const code = Array.from(bytes, (b) => String(b % 10)).join('');
    if (easy.test(code) || runs.some((r) => r.includes(code))) continue;
    return code;
  }
}
