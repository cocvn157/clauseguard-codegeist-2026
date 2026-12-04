---
name: clauseguard-redline-skill
description: Evaluate enterprise MSA and DPA customer redlines across 6 corporate legal playbook clauses, calculate ACV liability-cap exposure, retrieve Teamwork Graph signed precedents, enforce GC/VP Finance/Security Counsel quorum, and seal SHA-256 signature approval receipts.
---

# ClauseGuard Enterprise Contract Redline Skill

Use this skill whenever Commercial Legal, General Counsel, VP Finance, Security Counsel, or Deal Desk teams ask whether a customer MSA or DPA redline package is safe to sign, want to compare counterparty redlines against corporate standard and approved fallback clauses, need Teamwork Graph deal precedents, or request recording an independent counsel quorum decision.

## Mandatory Commercial Redline Governance Rules

1. **Ground every legal verdict in live deterministic evaluation**:
   - Call `evaluate-contract-redlines` (`evaluate_contract_redlines` over MCP JSON-RPC) first to inspect all 6 deterministic clause gates (`liability_cap`, `ip_indemnity`, `ai_data_rights`, `breach_sla`, `venue_termination`, `data_residency`).
   - Always cite exact Jira deal keys (e.g. `LEGAL-614`), Contract IDs (e.g. `MSA-2026-HEL-01`), clause section citations (`§ 8.1`, `§ 9.2`, `§ 5.4`, `§ 7.3`, `§ 12.1`, `§ 6.2`), dollar liability exposure multiples of ACV, and Confluence playbook IDs.
2. **Test approved fallback positions before escalating**:
   - Call `apply-fallback-clause` to model moving a Tier-1 blocking counterparty redline (such as Uncapped Liability or Unilateral AI Training Rights) to `approved_fallback` or `corporate_standard` and quantify the resulting risk score drop and exposure reduction.
3. **Verify Teamwork Graph precedent lineage**:
   - Call `lookup-clause-precedents` (`lookup_clause_precedents`) to inspect prior signed enterprise customer deals, Confluence corporate redline playbooks, and counsel approver chains (`tg:deal:...`, `tg:page:...`, `tg:user:...`).
4. **Enforce multi-counsel quorum and separation of duties**:
   - Never allow the Deal Sponsor or Account Executive (`requester.accountId`) to self-approve a clause exception.
   - Tier-1 redline blockers (uncapped/super-cap liability `> 2x ACV`, unilateral AI model training rights, sub-24h breach SLA, or non-mutual IP indemnity) require independent **General Counsel + VP Finance** (and **Security Counsel** whenever security/DPA clauses carry exceptions) quorum before releasing for signature.
5. **Seal signature approvals with FIPS 180-4 SHA-256 receipts**:
   - Call `approve-clause-exception` (`approve_clause_exception`) only when explicitly requested to append an independent counsel sign-off to the hash-chained Signature Approval Ledger in Forge KVS.
