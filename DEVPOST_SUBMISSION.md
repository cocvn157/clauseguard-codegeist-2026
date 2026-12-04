# Atlassian Codegeist 2026 Submission — ClauseGuard Forge

- **App Name:** ClauseGuard Forge
- **Primary Track:** Track 2 — Apps for Business Teams (`$120,000` cash prize pool)
- **Bonus Categories Targeted (`$1,500` each):**
  - Best Rovo Agent & Skill (`rovo:agent` + `rovo:skill`)
  - Best Rovo MCP Server Integration (`rovo:mcp` + 4 Forge `action` modules + JSON-RPC 2.0 `webtrigger`)
  - Best Teamwork Graph Integration (`read:graph:issue:jira`, `read:graph:issue-comment:jira`, `read:graph:issue-remote-link:jira`, `read:graph:project:jira`, `read:graph:page:confluence`, `read:graph:team:atlassian`, `read:graph:user:atlassian`)
- **Submission Deadline:** December 23, 2026 (`03:00 VN`)

## Problem Statement

Commercial Legal, Deal Desk, Finance, and InfoSec teams handle enterprise MSA and DPA customer redlines across disconnected Word documents, Slack threads, and Jira tickets. Without a deterministic clause gate inside Jira and Rovo, uncapped consequential liability demands, non-mutual IP indemnities, broad cross-tenant AI model training clauses, sub-24-hour security breach SLAs, 30-day termination-for-convenience clauses that break ASC 606 revenue recognition, and stripped EU 2021 SCC annexes stall quarter-end signatures or slip past executive quorum without an auditable cryptographic record.

## What ClauseGuard Forge Delivers

1. **Jira Issue Panel & Legal Playbook Desk (`ClauseGuard MSA & DPA Redline Gate` / `ClauseGuard Legal Playbook Desk`):**
   - Evaluates incoming enterprise MSA and DPA contracts across 6 deterministic commercial playbook rules (`§ 8.1` Liability Cap & Super-Cap vs ACV Multiple, `§ 9.2` IP Indemnification Symmetry, `§ 5.4` AI Model Training & Publicity Rights, `§ 7.3` Security Breach Notification SLA, `§ 12.1` Governing Venue & Termination for Convenience, and `§ 6.2` Data Residency & EU SCC 2021 Controls).
   - Computes exact aggregate liability exposure (`Uncapped` vs `2.0x/3.0x ACV` dollar ceiling), composite `0–100` Deal Risk Score, and actionable signature verdict (`BLOCKED_REDLINE_POLICY`, `QUORUM_REQUIRED`, `READY_FOR_SIGNATURE`).
2. **Interactive Side-by-Side Redline Diff & Fallback Negotiator:**
   - Displays corporate standard baseline text with burgundy strikethroughs beside the active negotiated draft, allowing counsel to switch any clause between `Counterparty redline`, `Approved fallback`, and `Corporate standard` and immediately observe exposure, risk score, and quorum requirements recompute live.
3. **Teamwork Graph Precedent Lineage Explorer:**
   - Renders an interactive SVG lineage connecting the active Jira legal deal (`tg:deal:...`) to prior signed enterprise customer exceptions (`tg:issue:...`), Confluence legal playbook pages (`tg:page:...`), and designated counsel approvers (`tg:user:...`) with per-clause filtering and URN inspection.
4. **Rovo Agent (`ClauseGuard Rovo Co-Pilot`), Rovo Skill, Rovo MCP & JSON-RPC 2.0 Webtrigger:**
   - Exposes 4 Forge Rovo actions (`evaluate-contract-redlines`, `lookup-clause-precedents`, `apply-fallback-clause`, `approve-clause-exception`), a Jira issue update `trigger` (`avi:jira:updated:issue`), and an HTTPS JSON-RPC 2.0 MCP `webtrigger` (`evaluate_contract_redlines`, `lookup_clause_precedents`, `apply_fallback_clause`, `approve_clause_exception`) with 5-step grounded reasoning traces.
5. **Counsel Quorum Sign-Off Desk & FIPS 180-4 SHA-256 Signature Approval Ledger:**
   - Enforces independent General Counsel, VP Finance, and Security Counsel quorum and blocks deal requester self-approval.
   - Seals hash-chained receipts in `@forge/kvs`, includes a live Tamper Detection Drill, and exports deterministic JSON Signature Approval Certificates and Jira ADF v1 legal briefs.

## Forge Deployment Steps (Shared 90-Day Developer Site — PowerShell)

ClauseGuard Forge ships with a synthetic placeholder App ID in `manifest.yml` (`ari:cloud:ecosystem::app/00000000-0000-4000-8000-000000000000`) and deploys cleanly alongside existing entries on your shared 90-day Atlassian developer site:

```powershell
# 1. Authenticate Forge CLI
forge login

# 2. Build Custom UI bundle, run 65 Vitest tests & Forge AST lint
npm.cmd run build
npx.cmd vitest run
npm.cmd run validate:manifest

# 3. Register a new Forge App ID into manifest.yml, deploy, and install into Jira
forge register --name "ClauseGuard Forge"
forge deploy -e development
forge install --site <your-90day-site>.atlassian.net --product jira --environment development
```

## Links

- **GitHub Repository:** https://github.com/cocvn157/clauseguard-codegeist-2026
- **Live Standalone App (GitHub Pages):** https://cocvn157.github.io/clauseguard-codegeist-2026/
- **HD Demo Video (Direct CDN):** https://cdn.jsdelivr.net/gh/cocvn157/clauseguard-codegeist-2026@media/clauseguard-demo.mp4
