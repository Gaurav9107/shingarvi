const VERIFY_ACCESS_TOKEN_URL = 'https://control.msg91.com/api/v5/widget/verifyAccessToken';

type Msg91TokenVerification =
  | { ok: true; identifier: string }
  | { ok: false; status: number; code?: string };

/** Validates a Web SDK access token with MSG91 using the server-only Auth Key. */
export const verifyMsg91AccessToken = async (accessToken: string): Promise<Msg91TokenVerification> => {
  // MSG91_AUTH is supported as a backwards-compatible alias for existing .env files.
  const authKey = process.env.MSG91_AUTH_KEY || process.env.MSG91_AUTH;
  if (!authKey) throw new Error('MSG91_AUTH_KEY (or MSG91_AUTH) must be configured');

  const response = await fetch(VERIFY_ACCESS_TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ authkey: authKey, 'access-token': accessToken }),
    signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok || String(payload.type).toLowerCase() !== 'success') {
    const code = typeof payload.code === 'string' || typeof payload.code === 'number'
      ? String(payload.code).slice(0, 64)
      : undefined;
    return { ok: false, status: response.status, code };
  }
  return { ok: true, identifier: typeof payload.message === 'string' ? payload.message : '' };
};
