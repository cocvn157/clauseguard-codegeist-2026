import { describe, expect, it } from 'vitest';
import { applyAllApprovedFallbacks, buildSeedLedgers } from '../src/engine/clauseGuardEngine';
import { cloneContracts, COUNSEL_DIRECTORY } from '../src/engine/fixtures';
import {
  dispatchClauseGuardTool,
  handleMcpJsonRpc,
  MCP_PROTOCOL_VERSION,
  MCP_TOOL_CATALOG
} from '../src/mcpHandler';
import { mcpWebtriggerHandler, onJiraIssueUpdated } from '../src/rovoActions';

function createRuntimeState() {
  const contracts = cloneContracts();
  const ledgers = buildSeedLedgers(contracts);
  return { contracts, ledgers };
}

describe('MCP JSON-RPC 2.0 handler, Rovo tool dispatcher, and Forge triggers', () => {
  it('handles MCP JSON-RPC 2.0 initialize handshake', async () => {
    const res = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 1, method: 'initialize' },
      createRuntimeState()
    );
    expect(res.error).toBeUndefined();
    const result = res.result as { protocolVersion: string; serverInfo: { name: string } };
    expect(result.protocolVersion).toBe(MCP_PROTOCOL_VERSION);
    expect(result.serverInfo.name).toBe('clauseguard-forge-mcp');
  });

  it('lists all 4 ClauseGuard MCP tools via tools/list', async () => {
    const res = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 2, method: 'tools/list' },
      createRuntimeState()
    );
    const result = res.result as { tools: typeof MCP_TOOL_CATALOG };
    expect(result.tools).toHaveLength(4);
    expect(result.tools.map((t) => t.name)).toEqual([
      'evaluate_contract_redlines',
      'lookup_clause_precedents',
      'apply_fallback_clause',
      'approve_clause_exception'
    ]);
  });

  it('executes evaluate_contract_redlines over tools/call with 5-step grounded reasoning trace', async () => {
    const res = await handleMcpJsonRpc(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: {
          name: 'evaluate_contract_redlines',
          arguments: { contractOrIssueKey: 'LEGAL-614' }
        }
      },
      createRuntimeState()
    );
    const result = res.result as {
      isError: boolean;
      content: Array<{ text: string }>;
      structuredContent: { ok: boolean; reasoningTrace: string[] };
    };
    expect(result.isError).toBe(false);
    expect(result.content[0].text).toContain('LEGAL-614');
    expect(result.content[0].text).toContain('BLOCKED_REDLINE_POLICY');
    expect(result.structuredContent.reasoningTrace).toHaveLength(5);
  });

  it('supports kebab-case Forge Rovo action aliases (evaluate-contract-redlines)', async () => {
    const out = await dispatchClauseGuardTool(
      'evaluate-contract-redlines',
      { contractOrIssueKey: 'MSA-2026-VRD-04' },
      createRuntimeState()
    );
    expect(out.ok).toBe(true);
    expect(out.tool).toBe('evaluate_contract_redlines');
    expect(out.summary).toContain('READY_FOR_SIGNATURE');
  });

  it('executes lookup_clause_precedents with optional clauseId filter', async () => {
    const out = await dispatchClauseGuardTool(
      'lookup_clause_precedents',
      { contractOrIssueKey: 'LEGAL-614', clauseId: 'breach_sla' },
      createRuntimeState()
    );
    expect(out.ok).toBe(true);
    expect(out.summary).toContain('1 Teamwork Graph signed enterprise precedent');
  });

  it('simulates apply_fallback_clause non-destructively and computes before/after risk drop', async () => {
    const state = createRuntimeState();
    const out = await dispatchClauseGuardTool(
      'apply_fallback_clause',
      {
        contractOrIssueKey: 'MSA-2026-HEL-01',
        clauseId: 'liability_cap',
        stance: 'approved_fallback'
      },
      state
    );
    expect(out.ok).toBe(true);
    const data = out.data as {
      before: { dealRiskScore: number };
      after: { dealRiskScore: number; exposureSummary: string };
    };
    expect(data.after.dealRiskScore).toBeLessThan(data.before.dealRiskScore);
    expect(data.after.exposureSummary).toContain('$1,440,000');
    // Original contract remains untouched (non-destructive simulation)
    expect(state.contracts[0].clauses[0].stance).toBe('counterparty_redline');
  });

  it('rejects invalid clauseId or stance on apply_fallback_clause', async () => {
    const badClause = await dispatchClauseGuardTool(
      'apply_fallback_clause',
      { contractOrIssueKey: 'LEGAL-614', clauseId: 'unknown_clause', stance: 'approved_fallback' },
      createRuntimeState()
    );
    expect(badClause.ok).toBe(false);

    const badStance = await dispatchClauseGuardTool(
      'apply_fallback_clause',
      { contractOrIssueKey: 'LEGAL-614', clauseId: 'liability_cap', stance: 'yolo_sign' },
      createRuntimeState()
    );
    expect(badStance.ok).toBe(false);
  });

  it('seals independent counsel receipt via approve_clause_exception and invokes persistence callback', async () => {
    const state = createRuntimeState();
    state.contracts[0] = applyAllApprovedFallbacks(state.contracts[0]);
    let persistedCount = 0;

    const out = await dispatchClauseGuardTool(
      'approve_clause_exception',
      {
        contractOrIssueKey: 'LEGAL-614',
        decision: 'approve_exception',
        approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
        approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
        approverRole: 'GENERAL_COUNSEL',
        rationale: 'Approved 2.0x/3.0x ACV fallback via MCP JSON-RPC.'
      },
      {
        ...state,
        onPersistReceipt: (_contractId, ledger) => {
          persistedCount = ledger.length;
        }
      }
    );

    expect(out.ok).toBe(true);
    expect(persistedCount).toBe(1);
    expect(out.summary).toContain('SIG-LEGAL-614-001');
  });

  it('rejects self-approval and invalid roles via approve_clause_exception', async () => {
    const state = createRuntimeState();
    const selfAttempt = await dispatchClauseGuardTool(
      'approve_clause_exception',
      {
        contractOrIssueKey: 'LEGAL-614',
        decision: 'approve_exception',
        approverId: state.contracts[0].requester.accountId,
        approverName: state.contracts[0].requester.displayName,
        approverRole: 'GENERAL_COUNSEL',
        rationale: 'Trying to self-approve through MCP tool.'
      },
      state
    );
    expect(selfAttempt.ok).toBe(false);
    expect(selfAttempt.summary).toContain('Separation of duties');

    const badRole = await dispatchClauseGuardTool(
      'approve_clause_exception',
      {
        contractOrIssueKey: 'LEGAL-614',
        decision: 'approve_exception',
        approverId: '557058:someone',
        approverName: 'Someone',
        approverRole: 'INTERN',
        rationale: 'Invalid role check.'
      },
      state
    );
    expect(badRole.ok).toBe(false);
  });

  it('returns standard JSON-RPC error codes for invalid envelope, missing tool name, and unknown method', async () => {
    const state = createRuntimeState();
    const badEnv = await handleMcpJsonRpc({ id: 10 }, state);
    expect(badEnv.error?.code).toBe(-32600);

    const badMethod = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 11, method: 'resources/read' as 'initialize' },
      state
    );
    expect(badMethod.error?.code).toBe(-32601);

    const missingTool = await handleMcpJsonRpc(
      { jsonrpc: '2.0', id: 12, method: 'tools/call', params: {} },
      state
    );
    expect(missingTool.error?.code).toBe(-32602);
  });

  it('handles Forge webtrigger GET discovery, POST JSON-RPC, and malformed JSON 400 error', async () => {
    const getRes = await mcpWebtriggerHandler({ method: 'GET' });
    expect(getRes.statusCode).toBe(200);
    expect(JSON.parse(getRes.body).service).toBe('clauseguard-forge-mcp');

    const badJsonRes = await mcpWebtriggerHandler({ method: 'POST', body: '{not-valid-json' });
    expect(badJsonRes.statusCode).toBe(400);
    expect(JSON.parse(badJsonRes.body).error.code).toBe(-32700);

    const postRes = await mcpWebtriggerHandler({
      method: 'POST',
      body: JSON.stringify({ jsonrpc: '2.0', id: 99, method: 'tools/list' })
    });
    expect(postRes.statusCode).toBe(200);
    expect(JSON.parse(postRes.body).result.tools).toHaveLength(4);
  });

  it('evaluates Jira issue update trigger payload cleanly via onJiraIssueUpdated', async () => {
    const res = await onJiraIssueUpdated({ issue: { key: 'LEGAL-628' } });
    expect(res.triggeredFor).toBe('LEGAL-628');
    expect(res.contractId).toBe('MSA-2026-NRV-02');
    expect(res.verdict).toBe('QUORUM_REQUIRED');
    expect(res.missingQuorumRoles).toEqual(['GENERAL_COUNSEL', 'VP_FINANCE']);
  });
});
