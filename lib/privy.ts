import { PrivyClient } from '@privy-io/node';

const globalForPrivy = globalThis as unknown as {
  __stipendPrivy?: PrivyClient;
};

function privyAppId(): string {
  return (process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? process.env.PRIVY_APP_ID ?? '').trim();
}

function privyAppSecret(): string {
  return (process.env.PRIVY_APP_SECRET ?? '').trim();
}

export function privyConfigured(): boolean {
  return Boolean(privyAppId() && privyAppSecret());
}

function getPrivyClient(): PrivyClient {
  if (!globalForPrivy.__stipendPrivy) {
    globalForPrivy.__stipendPrivy = new PrivyClient({
      appId: privyAppId(),
      appSecret: privyAppSecret(),
    });
  }
  return globalForPrivy.__stipendPrivy;
}

function cookieValue(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) {
      const value = rest.join('=').trim();
      return value ? decodeURIComponent(value) : null;
    }
  }
  return null;
}

/**
 * Extracts a Privy user access token from either the Authorization Bearer header
 * (ignoring Stipend machine tokens that begin with `stp_`) or the `privy-token`
 * cookie when HTTP-only cookies are enabled in Privy.
 */
export function extractPrivyToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (token && !token.startsWith('stp_')) {
      return token;
    }
  }
  return cookieValue(request.headers.get('cookie'), 'privy-token');
}

export interface VerifiedPrivyUser {
  userId: string;
}

/**
 * Verifies the caller's Privy access token using `@privy-io/node` and returns
 * their Privy DID (`did:privy:...`), or `null` if missing/invalid/expired.
 */
export async function verifyPrivyRequest(request: Request): Promise<VerifiedPrivyUser | null> {
  if (!privyConfigured()) return null;
  const accessToken = extractPrivyToken(request);
  if (!accessToken) return null;
  try {
    const claims = await getPrivyClient().utils().auth().verifyAccessToken(accessToken);
    return claims.user_id ? { userId: claims.user_id } : null;
  } catch {
    return null;
  }
}
