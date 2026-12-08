'use client';

import { createContext, useContext } from 'react';
import { PrivyProvider, usePrivy, type User } from '@privy-io/react-auth';

const PRIVY_APP_ID = (process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? '').trim();

const PrivyEnabledContext = createContext(false);

export function Providers({ children }: { children: React.ReactNode }) {
  if (!PRIVY_APP_ID) {
    return (
      <PrivyEnabledContext.Provider value={false}>
        {children}
      </PrivyEnabledContext.Provider>
    );
  }

  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        embeddedWallets: {
          solana: {
            createOnLogin: 'users-without-wallets',
          },
        },
        appearance: {
          accentColor: '#FF4F2B',
          landingHeader: 'Sign in to Stipend',
          loginMessage: 'Sign in or create an account to manage your AI agent allowances and caps.',
        },
      }}
    >
      <PrivyEnabledContext.Provider value={true}>
        {children}
      </PrivyEnabledContext.Provider>
    </PrivyProvider>
  );
}

export interface AuthState {
  enabled: boolean;
  ready: boolean;
  authenticated: boolean;
  user: User | null;
  login: () => void;
  logout: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
}

const FALLBACK_AUTH: AuthState = {
  enabled: false,
  ready: true,
  authenticated: true,
  user: null,
  login: () => {},
  logout: async () => {},
  getAccessToken: async () => null,
};

function useActivePrivyAuth(): AuthState {
  const { ready, authenticated, user, login, logout, getAccessToken } = usePrivy();
  return {
    enabled: true,
    ready,
    authenticated,
    user,
    login,
    logout,
    getAccessToken,
  };
}

/**
 * Safe wrapper around `usePrivy()`. When `NEXT_PUBLIC_PRIVY_APP_ID` is set,
 * returns live Privy auth state. When unset (e.g., local fixture builds),
 * falls back cleanly without throwing.
 */
export function useAuth(): AuthState {
  const enabled = useContext(PrivyEnabledContext);
  if (!enabled) return FALLBACK_AUTH;
  // `enabled` is derived from a build-time env constant and never flips at runtime.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  return useActivePrivyAuth();
}

export function userDisplayLabel(user: User | null): string {
  if (!user) return '';
  if (user.email?.address) return user.email.address;
  if (user.google?.email) return user.google.email;
  if (user.github?.username) return `@${user.github.username}`;
  if (user.wallet?.address) {
    const addr = user.wallet.address;
    return addr.length > 10 ? `${addr.slice(0, 4)}…${addr.slice(-4)}` : addr;
  }
  return user.id.replace(/^did:privy:/, '').slice(0, 10);
}
