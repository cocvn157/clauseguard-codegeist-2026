import { describe, expect, it } from 'vitest';
import {
  appendSignatureReceipt,
  applyAllApprovedFallbacks,
  applyClauseStance,
  buildSeedLedgers,
  evaluateContractRedlines
} from '../src/engine/clauseGuardEngine';
import { cloneContracts, COUNSEL_DIRECTORY, findContractByKeyOrId } from '../src/engine/fixtures';

describe('Contract evaluation, risk scoring, and signature gate verdicts', () => {
  it('evaluates default hero deal MSA-2026-HEL-01 as BLOCKED_REDLINE_POLICY with 5 blockers and uncapped exposure', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const helios = contracts[0];
    const ev = evaluateContractRedlines(helios, ledgers[helios.contractId]);

    expect(ev.verdict).toBe('BLOCKED_REDLINE_POLICY');
    expect(ev.blockerCount).toBe(5);
    expect(ev.clearedCount).toBe(1);
    expect(ev.aggregateExposureUsd).toBeNull();
    expect(ev.dealRiskScore).toBe(94);
    expect(ev.quorum.requiredRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE', 'SECURITY_COUNSEL']);
  });

  it('reduces exposure and moves Helios to QUORUM_REQUIRED when applying all approved fallbacks', () => {
    const helios = cloneContracts()[0];
    const negotiated = applyAllApprovedFallbacks(helios);
    const ev = evaluateContractRedlines(negotiated, []);

    expect(ev.blockerCount).toBe(0);
    expect(ev.escalationCount).toBe(5);
    expect(ev.clearedCount).toBe(1);
    expect(ev.aggregateExposureUsd).toBe(1440000);
    expect(ev.effectiveCapMultiple).toBe(3.0);
    expect(ev.dealRiskScore).toBe(30);
    expect(ev.verdict).toBe('QUORUM_REQUIRED');
  });

  it('reaches READY_FOR_SIGNATURE automatically when all 6 clauses are moved to corporate_standard', () => {
    let deal = cloneContracts()[0];
    for (const clause of deal.clauses) {
      deal = applyClauseStance(deal, clause.clauseId, 'corporate_standard');
    }
    const ev = evaluateContractRedlines(deal, []);
    expect(ev.dealRiskScore).toBe(0);
    expect(ev.blockerCount).toBe(0);
    expect(ev.escalationCount).toBe(0);
    expect(ev.clearedCount).toBe(6);
    expect(ev.quorum.requiredRoles).toEqual([]);
    expect(ev.verdict).toBe('READY_FOR_SIGNATURE');
  });

  it('unlocks READY_FOR_SIGNATURE on Helios once all 3 independent counsel roles sign off on fallbacks', () => {
    const helios = applyAllApprovedFallbacks(cloneContracts()[0]);
    const ev0 = evaluateContractRedlines(helios, []);

    const s1 = appendSignatureReceipt(helios, ev0, [], {
      decision: 'approve_exception',
      approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
      approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'Approved 2.0x/3.0x super-cap and mutual IP fallback.'
    });
    expect(s1.ok).toBe(true);

    const ev1 = evaluateContractRedlines(helios, s1.ledger);
    expect(ev1.verdict).toBe('QUORUM_REQUIRED');
    expect(ev1.quorum.missingRoles).toEqual(['VP_FINANCE', 'SECURITY_COUNSEL']);

    const s2 = appendSignatureReceipt(helios, ev1, s1.ledger, {
      decision: 'approve_exception',
      approverId: COUNSEL_DIRECTORY.fin_marcus.accountId,
      approverName: COUNSEL_DIRECTORY.fin_marcus.displayName,
      approverRole: 'VP_FINANCE',
      rationale: 'Approved 36-month committed term and $1.44M financial super-cap.'
    });
    const ev2 = evaluateContractRedlines(helios, s2.ledger);
    expect(ev2.quorum.missingRoles).toEqual(['SECURITY_COUNSEL']);

    const s3 = appendSignatureReceipt(helios, ev2, s2.ledger, {
      decision: 'approve_signature',
      approverId: COUNSEL_DIRECTORY.sec_priya.accountId,
      approverName: COUNSEL_DIRECTORY.sec_priya.displayName,
      approverRole: 'SECURITY_COUNSEL',
      rationale: 'Approved 36h confirmed breach SLA and telemetry-only AI clause.'
    });
    const ev3 = evaluateContractRedlines(helios, s3.ledger);
    expect(ev3.verdict).toBe('READY_FOR_SIGNATURE');
    expect(ev3.quorum.quorumSatisfied).toBe(true);
    expect(ev3.quorum.missingRoles).toEqual([]);
  });

  it('evaluates Northridge MSA-2026-NRV-02 as QUORUM_REQUIRED with Security Counsel already signed', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const northridge = contracts[1];
    const ev = evaluateContractRedlines(northridge, ledgers[northridge.contractId]);

    expect(ev.verdict).toBe('QUORUM_REQUIRED');
    expect(ev.blockerCount).toBe(0);
    expect(ev.quorum.satisfiedRoles).toEqual(['SECURITY_COUNSEL']);
    expect(ev.quorum.missingRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE']);
    expect(ev.aggregateExposureUsd).toBe(2160000);
  });

  it('enforces GC + VP Finance quorum on >=$500k ACV deals even if only Security fallback remains', () => {
    let northridge = cloneContracts()[1];
    northridge = applyClauseStance(northridge, 'liability_cap', 'corporate_standard');
    northridge = applyClauseStance(northridge, 'venue_termination', 'corporate_standard');
    // Only breach_sla remains approved_fallback on a $720k ACV deal
    const ev = evaluateContractRedlines(northridge, []);
    expect(ev.quorum.requiredRoles).toContain('GENERAL_COUNSEL');
    expect(ev.quorum.requiredRoles).toContain('VP_FINANCE');
    expect(ev.quorum.requiredRoles).toContain('SECURITY_COUNSEL');
  });

  it('evaluates EMEA DPA-2026-KST-03 as BLOCKED_REDLINE_POLICY with 2 DPA blockers', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const kestrel = contracts[2];
    const ev = evaluateContractRedlines(kestrel, ledgers[kestrel.contractId]);

    expect(ev.verdict).toBe('BLOCKED_REDLINE_POLICY');
    expect(ev.blockerCount).toBe(2);
    expect(ev.clearedCount).toBe(4);
  });

  it('evaluates Veridian MSA-2026-VRD-04 as READY_FOR_SIGNATURE with 2 sealed seed receipts', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const veridian = contracts[3];
    const ev = evaluateContractRedlines(veridian, ledgers[veridian.contractId]);

    expect(ev.verdict).toBe('READY_FOR_SIGNATURE');
    expect(ev.quorum.satisfiedRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE']);
    expect(ledgers[veridian.contractId]).toHaveLength(2);
  });

  it('clamps dealRiskScore to [0, 100] even if all 6 clauses are redlined as blockers', () => {
    let helios = cloneContracts()[0];
    helios = applyClauseStance(helios, 'data_residency', 'counterparty_redline');
    const ev = evaluateContractRedlines(helios, []);
    expect(ev.blockerCount).toBe(6);
    expect(ev.dealRiskScore).toBe(100);
  });

  it('resolves contracts by Contract ID, Jira issue key, partial counterparty name, or default fallback', () => {
    const contracts = cloneContracts();
    expect(findContractByKeyOrId(contracts, 'LEGAL-628').contractId).toBe('MSA-2026-NRV-02');
    expect(findContractByKeyOrId(contracts, 'dpa-2026-kst-03').jiraIssueKey).toBe('LEGAL-639');
    expect(findContractByKeyOrId(contracts, 'Veridian').contractId).toBe('MSA-2026-VRD-04');
    expect(findContractByKeyOrId(contracts, 'NON-EXISTENT').contractId).toBe('MSA-2026-HEL-01');
  });
});
