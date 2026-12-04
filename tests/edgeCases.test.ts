import { describe, expect, it } from 'vitest';
import {
  buildPrecedentGraph,
  evaluateContractRedlines,
  GENESIS_HASH,
  tamperLedgerForDrill,
  verifyLedgerChain
} from '../src/engine/clauseGuardEngine';
import { cloneContracts, COUNSEL_DIRECTORY } from '../src/engine/fixtures';
import {
  applyFallbackClauseAction,
  approveClauseExceptionAction,
  evaluateContractRedlinesAction,
  lookupClausePrecedentsAction
} from '../src/rovoActions';
import { dispatchClauseGuardTool } from '../src/mcpHandler';

describe('Forge Rovo Action wrappers and edge-case invariants', () => {
  it('verifyLedgerChain reports empty ledger valid with GENESIS_HASH head', () => {
    const res = verifyLedgerChain([]);
    expect(res.valid).toBe(true);
    expect(res.entriesChecked).toBe(0);
    expect(res.headHash).toBe(GENESIS_HASH);
  });

  it('tamperLedgerForDrill is a no-op on an empty ledger', () => {
    expect(tamperLedgerForDrill([])).toEqual([]);
  });

  it('evaluateContractRedlinesAction handles wrapped Forge payload events', async () => {
    const res = await evaluateContractRedlinesAction({
      payload: { contractOrIssueKey: 'LEGAL-614' }
    });
    expect(res.ok).toBe(true);
    expect(res.summary).toContain('Helios BioDiagnostics Corp.');
  });

  it('lookupClausePrecedentsAction returns Teamwork Graph precedents for LEGAL-639', async () => {
    const res = await lookupClausePrecedentsAction({
      payload: { contractOrIssueKey: 'LEGAL-639', clauseId: 'data_residency' }
    });
    expect(res.ok).toBe(true);
    expect(res.summary).toContain('LEGAL-639');
  });

  it('applyFallbackClauseAction simulates switching breach_sla to approved_fallback', async () => {
    const res = await applyFallbackClauseAction({
      payload: {
        contractOrIssueKey: 'LEGAL-614',
        clauseId: 'breach_sla',
        stance: 'approved_fallback'
      }
    });
    expect(res.ok).toBe(true);
    expect(res.summary).toContain('§ 7.3');
  });

  it('approveClauseExceptionAction blocks deal requester self-approval through Forge action wrapper', async () => {
    const helios = cloneContracts()[0];
    const res = await approveClauseExceptionAction({
      payload: {
        contractOrIssueKey: 'LEGAL-614',
        decision: 'approve_exception',
        approverId: helios.requester.accountId,
        approverName: helios.requester.displayName,
        approverRole: 'GENERAL_COUNSEL',
        rationale: 'Self-approval attempt from Rovo action.'
      }
    });
    expect(res.ok).toBe(false);
    expect(res.summary).toContain('Separation of duties');
  });

  it('approveClauseExceptionAction succeeds for independent counsel sign-off on Northridge', async () => {
    const res = await approveClauseExceptionAction({
      payload: {
        contractOrIssueKey: 'LEGAL-628',
        decision: 'approve_exception',
        approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
        approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
        approverRole: 'GENERAL_COUNSEL',
        rationale: 'GC sign-off via Rovo Action for Northridge 2.0x/3.0x fallback.'
      }
    });
    expect(res.ok).toBe(true);
    expect(res.summary).toContain('LEGAL-628');
  });

  it('dispatchClauseGuardTool returns structured error for unknown tool name', async () => {
    const res = await dispatchClauseGuardTool(
      'non_existent_tool',
      { contractOrIssueKey: 'LEGAL-614' },
      { contracts: cloneContracts(), ledgers: {} }
    );
    expect(res.ok).toBe(false);
    expect(res.summary).toContain('Unknown MCP tool');
  });

  it('every seeded contract evaluates cleanly across all 6 clauses and builds valid Teamwork Graph', () => {
    const contracts = cloneContracts();
    for (const contract of contracts) {
      expect(contract.clauses).toHaveLength(6);
      const ev = evaluateContractRedlines(contract, []);
      expect(ev.clauseResults).toHaveLength(6);
      expect(ev.dealRiskScore).toBeGreaterThanOrEqual(0);
      expect(ev.dealRiskScore).toBeLessThanOrEqual(100);
      const graph = buildPrecedentGraph(contract);
      expect(graph.nodes.length).toBeGreaterThanOrEqual(3);
    }
  });
});
