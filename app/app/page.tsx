import type { Metadata } from 'next';
import Console from '../components/Console';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Console — Stipend',
};

export default async function ConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ agent?: string }>;
}) {
  const { agent } = await searchParams;
  return <Console initialAgentId={agent} />;
}
