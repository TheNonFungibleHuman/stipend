import type { Metadata } from 'next';
import { AuthorizeAgent } from '../../components/AuthorizeAgent';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Authorize MCP agent — Stipend',
};

export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const { code } = await searchParams;
  return <AuthorizeAgent initialCode={code} />;
}
