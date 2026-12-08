import { NextResponse } from 'next/server';
import { agentsForUser, allAgents, ensureDemoAgent, toPublic } from '@/lib/agents';
import { listRuns, mergeSummaries, spentToday, summariesFromLedger } from '@/lib/agent';
import { bootstrap, FundingRequiredError, liveSnapshot } from '@/lib/bootstrap';
import { HOSTILE_SERVICE, SERVICES } from '@/lib/config';
import { llmConfigured, llmLabel } from '@/lib/llm';
import { privyConfigured, verifyPrivyRequest } from '@/lib/privy';
import { getLedger } from '@/lib/store';
import { wallets } from '@/lib/wallets';

export const dynamic = 'force-dynamic';

/** Everything the console needs for the signed-in user's active agent, in one poll. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const refresh = url.searchParams.get('refresh') === '1';

  // Recorded session, for building and reviewing the interface without devnet.
  if (process.env.STIPEND_FIXTURE === '1') {
    const { fixtureLedger, fixtureRun, fixtureSnapshot } = await import('@/lib/fixture');
    const { mergeSummaries, summariesFromLedger } = await import('@/lib/agent');
    const ledger = fixtureLedger();
    const live = [fixtureRun('normal')];
    const snapshot = fixtureSnapshot();
    return NextResponse.json({
      ok: true,
      needsFunding: false,
      fixture: true,
      snapshot,
      policy: snapshot.policy,
      spentToday: ledger
        .filter((entry) => entry.decision === 'settled')
        .reduce((sum, entry) => sum + entry.price, 0),
      ledger,
      services: SERVICES,
      hostileService: HOSTILE_SERVICE,
      llm: { configured: llmConfigured(), label: llmLabel() },
      runs: live,
      runSummaries: mergeSummaries(summariesFromLedger(ledger), live),
      agents: [
        {
          id: snapshot.agent.id,
          name: snapshot.agent.name,
          address: snapshot.agent.address,
          token: 'stp_demo_token_do_not_use',
          policy: snapshot.policy,
          createdAt: new Date(Date.now() - 86_400_000).toISOString(),
          demo: true,
          tokensRaw: snapshot.agent.tokensRaw,
        },
      ],
      activeAgentId: snapshot.agent.id,
    });
  }

  const auth = await verifyPrivyRequest(request);
  if (privyConfigured() && !auth) {
    return NextResponse.json({ ok: false, error: 'Sign in required' }, { status: 401 });
  }

  // Opened only after auth and fixture checks above, so unauthenticated requests
  // or recorded sessions never touch `.devnet/`.
  const { treasury } = await wallets();

  try {
    await bootstrap();

    const userAgents = auth
      ? await agentsForUser(auth.userId)
      : (await allAgents()).length > 0
        ? await allAgents()
        : [await ensureDemoAgent()];

    const requestedParam = url.searchParams.get('agent');
    const selected =
      (requestedParam ? userAgents.find((agent) => agent.id === requestedParam) : undefined) ??
      userAgents[0];

    const snapshot = await liveSnapshot(selected?.id, refresh ? 0 : 1500);
    const demoId = userAgents.find((agent) => agent.demo)?.id;
    const ledger = (await getLedger()).filter(
      (entry) =>
        entry.agentId === snapshot.agent.id ||
        (entry.agentId === undefined && snapshot.agent.id === demoId),
    );
    const live = await listRuns(snapshot.agent.id);

    return NextResponse.json({
      ok: true,
      needsFunding: false,
      snapshot,
      policy: snapshot.policy,
      spentToday: spentToday(ledger, snapshot.agent.id),
      ledger,
      services: SERVICES,
      hostileService: HOSTILE_SERVICE,
      llm: { configured: llmConfigured(), label: llmLabel() },
      runs: live,
      runSummaries: mergeSummaries(summariesFromLedger(ledger), live),
      agents: userAgents.map((agent) =>
        toPublic(agent, agent.id === snapshot.agent.id ? snapshot.agent.tokensRaw : undefined),
      ),
      activeAgentId: snapshot.agent.id,
    });
  } catch (error) {
    if (error instanceof FundingRequiredError) {
      return NextResponse.json({
        ok: false,
        needsFunding: true,
        treasuryAddress: error.address,
        solBalance: error.solBalance,
        faucetUrl: 'https://faucet.solana.com',
        message:
          'The devnet faucet is closed, so the treasury needs one transfer before it can pay fees.',
      });
    }
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { ok: false, needsFunding: false, treasuryAddress: treasury.publicKey.toBase58(), error: message },
      { status: 500 },
    );
  }
}
