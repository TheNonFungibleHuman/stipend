/**
 * Verifies the Privy + live demo authentication boundaries:
 * - Unauthenticated /api/state opens the public live demo agent ONLY (never personal agents).
 * - Unauthenticated /api/agents returns 401 when Privy is configured.
 * - /api/health remains publicly reachable.
 *
 * Run against a local server:
 *   node tools/auth-check.mjs
 */
import http from 'node:http';

const BASE = new URL(process.env.STIPEND_TEST_URL ?? 'http://127.0.0.1:4310');
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    console.log(`  ok   ${name}`);
  } else {
    failures.push(`${name}${detail ? `: ${detail}` : ''}`);
    console.log(`  FAIL ${name}${detail ? `: ${detail}` : ''}`);
  }
}

function get(path, headers = {}) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        hostname: BASE.hostname,
        port: BASE.port || 80,
        path,
        method: 'GET',
        headers,
      },
      (response) => {
        let body = '';
        response.on('data', (chunk) => {
          body += chunk;
        });
        response.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(body);
          } catch {
            json = null;
          }
          resolve({ status: response.statusCode ?? 0, body, json });
        });
      },
    );
    request.on('error', reject);
    request.end();
  });
}

try {
  const unauthState = await get('/api/state');
  const agents = unauthState.json?.agents ?? [];
  check('unauthenticated /api/state serves the live demo (200)', unauthState.status === 200, `status ${unauthState.status}`);
  check('unauthenticated /api/state returns demo agent only', agents.length > 0 && agents.every((a) => a.demo === true), agents.map((a) => a.name).join(','));

  const unauthAgents = await get('/api/agents');
  check('unauthenticated /api/agents returns 401 when Privy is configured', unauthAgents.status === 401, `status ${unauthAgents.status}`);

  const health = await get('/api/health');
  check('/api/health remains publicly reachable', health.status === 200, `status ${health.status}`);
} catch (error) {
  failures.push(`could not reach ${BASE.origin}: ${error instanceof Error ? error.message : String(error)}`);
  console.log(`  FAIL could not reach ${BASE.origin}. Start it with "pnpm start".`);
}

if (failures.length > 0) {
  console.log(`\n${failures.length} failed`);
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log('\nPASS: live demo is open without sign-in and personal agents stay protected');
