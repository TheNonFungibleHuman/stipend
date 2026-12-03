# Lessons

One line per correction. A trigger seen twice is marked **check owed**: it becomes a lint, a
test, or a rule in `AGENTS.md` rather than a note nobody rereads.

- patching source files with PowerShell Set-Content — Never rewrite source files with PowerShell text replacement. Use the edit or write tools. Set-Content produced a Proof.tsx that Turbopack could not read and the failure surfaced only as 'failed to convert rope into string' with no filename; the webpack build named the file. [check: Build with pnpm build after any source edit (Turbopack), and use pnpm exec next build --webpack to get a filename when the Turbopack parse error is opaque.]
