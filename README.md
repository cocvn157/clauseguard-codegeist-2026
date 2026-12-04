# ClauseGuard Forge

**Deterministic Enterprise MSA & DPA Redline Policy Engine, Liability-Cap & Indemnification Playbook Gate, Teamwork Graph Precedent Lookup, Counsel Quorum Sign-Off Desk, Rovo Agent + MCP JSON-RPC Server, and FIPS 180-4 SHA-256 Signature Approval Ledger on Atlassian Forge.**

- **Live Standalone App (GitHub Pages):** https://cocvn157.github.io/clauseguard-codegeist-2026/
- **HD Demo Video (Direct CDN):** https://cdn.jsdelivr.net/gh/cocvn157/clauseguard-codegeist-2026@media/clauseguard-demo.mp4
- **Atlassian Codegeist 2026 Track:** Track 2 — Apps for Business Teams + Best Rovo Agent / Rovo MCP / Teamwork Graph Bonuses

![ClauseGuard Forge Desk](demo/screenshot.png)

## Why ClauseGuard Forge Exists

Enterprise Legal, Finance, and Security teams lose days every quarter manually comparing incoming customer MSA and DPA redlines against internal playbooks. Dangerous counterparty insertions — uncapped consequential liability, one-way vendor IP indemnification, broad AI foundation-model training rights, unworkable 12-hour unconfirmed breach notification SLAs, 30-day termination for convenience breaking ASC 606 RPO recognition, or stripped EU 2021 SCC annexes — routinely slip through email threads without structured counsel quorum or verifiable signature provenance.

ClauseGuard Forge embeds a deterministic commercial redline gatekeeper directly inside **Jira** (`jira:issuePanel` + `jira:globalPage`), **Atlassian Rovo** (`rovo:agent`, `rovo:skill`, `rovo:mcp`, 4 Forge `action` modules), **Forge Triggers** (`avi:jira:updated:issue`), and an HTTPS **MCP JSON-RPC 2.0 `webtrigger`**.

## Key Capabilities

1. **6 Deterministic Commercial Contract Clause Rules (`src/engine/clauseGuardEngine.ts`)**
   - `§ 8.1` **Aggregate Liability Cap & Super-Cap** — flags uncapped direct/consequential liability or `> 3.0x ACV` redlines as Tier-1 `BLOCKER`, computes exact dollar exposure multiples against deal ACV, and offers playbook-backed `2.0x ACV` general / `3.0x ACV` Data+IP super-cap Approved Fallbacks.
   - `§ 9.2` **IP Indemnification Symmetry** — detects non-mutual one-way vendor IP indemnity stripping customer-data reciprocity and combination carve-outs.
   - `§ 5.4` **AI Model Training & Publicity Rights** — blocks unilateral cross-tenant AI training licenses and unauthorized external security-audit disclosures.
   - `§ 7.3` **Security Breach Notification SLA** — blocks operationally unenforceable sub-24-hour raw alert SLAs and steers deals toward `36h` post-confirmation fallback or `72h` corporate standard.
   - `§ 12.1` **Governing Venue & Termination for Convenience** — catches `<= 60`-day termination-for-convenience clauses that break ASC 606 multi-year RPO booking recognition.
   - `§ 6.2` **Data Residency & EU SCC 2021 Controls** — guards EU 2021 SCC Module 2 safeguards and logical EU-Frankfurt / US-East region pinning against bare-metal physical audit demands.
2. **Side-by-Side Clause Redline Diff & Fallback Negotiator**
   - Interactive legal-editorial review sheet switching any clause live between **Counterparty redline**, **Approved fallback**, and **Corporate standard**, recomputing aggregate dollar liability exposure, composite `0–100` Deal Risk Score, required counsel quorum roles, and Signature Gate Verdict (`BLOCKED_REDLINE_POLICY`, `QUORUM_REQUIRED`, `READY_FOR_SIGNATURE`).
3. **Teamwork Graph Precedent Lineage (`src/engine/clauseGuardEngine.ts` + `static/src/PrecedentGraphSvg.tsx`)**
   - Traverses historical signed enterprise Jira deals (`tg:issue:...`), Confluence corporate legal playbooks (`tg:page:...`), and counsel signatories (`tg:user:...`) with interactive clause filtering and URN inspection.
4. **GC + VP Finance + Security Counsel Quorum & FIPS 180-4 SHA-256 Ledger**
   - Enforces strict **separation of duties** (the deal sponsor / AE can never self-approve a redline exception).
   - Blocks `approve_signature` while any Tier-1 blocker remains active.
   - Seals every counsel decision into a pure-TypeScript FIPS 180-4 SHA-256 hash-chained ledger (`previousHash -> receiptHash`) stored in `@forge/kvs`, includes a live **Tamper Detection Drill**, and exports both **JSON Signature Approval Certificates** and **Jira ADF v1 Legal Briefs**.
5. **Rovo Agent, Rovo Skill, Rovo MCP & JSON-RPC 2.0 Webtrigger (`src/mcpHandler.ts` + `src/rovoActions.ts`)**
   - Exposes 4 Forge Rovo actions + JSON-RPC 2.0 `initialize`, `tools/list`, `tools/call` for:
     - `evaluate_contract_redlines` (`evaluate-contract-redlines`)
     - `lookup_clause_precedents` (`lookup-clause-precedents`)
     - `apply_fallback_clause` (`apply-fallback-clause`)
     - `approve_clause_exception` (`approve-clause-exception`)

## Local Verification & Forge Deployment

```powershell
# 1. Install dependencies
npm.cmd install

# 2. Typecheck & build Custom UI ESM bundle into static/dist/
npm.cmd run build

# 3. Run all 65 Vitest unit & integration tests
npx.cmd vitest run

# 4. Validate Atlassian Forge manifest.yml & AST lint (0 errors, 0 warnings)
npm.cmd run validate:manifest

# 5. Deploy to your Atlassian 90-day Forge developer site
forge login
forge register --name "ClauseGuard Forge"
forge deploy -e development
forge install --site <your-90day-site>.atlassian.net --product jira --environment development
```

## Architecture

- `manifest.yml` — Forge `nodejs22.x` manifest declaring `jira:issuePanel`, `jira:globalPage`, `rovo:agent`, `rovo:skill`, `rovo:mcp`, 4 `action` modules, `trigger` (`avi:jira:updated:issue`), `webtrigger` (MCP JSON-RPC 2.0), and Teamwork Graph scopes.
- `src/engine/` — Pure deterministic redline policy engine, FIPS 180-4 SHA-256 hasher, 4 seeded enterprise MSA/DPA fixtures, Teamwork Graph precedent builder, and certificate / Jira ADF v1 exporters.
- `src/mcpHandler.ts` — Standards-compliant JSON-RPC 2.0 MCP server and Rovo tool dispatcher.
- `src/forge/forgeStore.ts`, `src/rovoActions.ts`, `src/index.ts` — Forge KVS persistence, Jira REST API enrichment & ADF comment posting, Rovo Action handlers, Jira issue trigger, and Custom UI resolver.
- `static/src/` — React 19 + `lucide-react` + bundled `IBM Plex Sans` / `IBM Plex Mono` Custom UI compiled into `static/dist/` for both Forge Custom UI and standalone GitHub Pages execution.

## License

MIT — see [LICENSE](LICENSE).
