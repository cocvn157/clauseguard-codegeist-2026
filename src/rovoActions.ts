import { evaluateContractRedlines, verifyLedgerChain } from './engine/clauseGuardEngine';
import { findContractByKeyOrId } from './engine/fixtures';
import type { ApprovalDecision, ApproverRole, McpJsonRpcRequest } from './engine/types';
import {
  loadContractsAndLedgers,
  persistQuorumDecision,
  postJiraBriefComment,
  saveContractLedger
} from './forge/forgeStore';
import {
  dispatchClauseGuardTool,
  formatWebtriggerResponse,
  handleMcpJsonRpc
} from './mcpHandler';

function extractPayload(event: unknown): Record<string, unknown> {
  if (!event || typeof event !== 'object') return {};
  const obj = event as Record<string, unknown>;
  if (obj.payload && typeof obj.payload === 'object') {
    return obj.payload as Record<string, unknown>;
  }
  return obj;
}

export async function evaluateContractRedlinesAction(event: unknown) {
  const args = extractPayload(event);
  const { contracts, ledgers } = await loadContractsAndLedgers();
  return dispatchClauseGuardTool('evaluate_contract_redlines', args, { contracts, ledgers });
}

export async function lookupClausePrecedentsAction(event: unknown) {
  const args = extractPayload(event);
  const { contracts, ledgers } = await loadContractsAndLedgers();
  return dispatchClauseGuardTool('lookup_clause_precedents', args, { contracts, ledgers });
}

export async function applyFallbackClauseAction(event: unknown) {
  const args = extractPayload(event);
  const { contracts, ledgers } = await loadContractsAndLedgers();
  return dispatchClauseGuardTool('apply_fallback_clause', args, { contracts, ledgers });
}

export async function approveClauseExceptionAction(event: unknown) {
  const args = extractPayload(event);
  const { contracts, ledgers } = await loadContractsAndLedgers();
  const persisted = await persistQuorumDecision({
    contractOrIssueKey: String(args.contractOrIssueKey ?? 'MSA-2026-HEL-01'),
    decision: String(args.decision ?? 'approve_exception') as ApprovalDecision,
    approverId: String(args.approverId ?? ''),
    approverName: String(args.approverName ?? ''),
    approverRole: String(args.approverRole ?? 'GENERAL_COUNSEL') as ApproverRole,
    rationale: String(args.rationale ?? ''),
    postJiraComment: Boolean(args.postJiraComment)
  });

  if (!persisted.ok) {
    return dispatchClauseGuardTool('approve_clause_exception', args, { contracts, ledgers });
  }

  ledgers[persisted.contract.contractId] = persisted.ledger;
  return dispatchClauseGuardTool(
    'evaluate_contract_redlines',
    { contractOrIssueKey: persisted.contract.contractId },
    { contracts, ledgers }
  );
}

export async function onJiraIssueUpdated(event: unknown) {
  const payload = extractPayload(event);
  const issue = payload.issue as { key?: string } | undefined;
  const issueKey = issue?.key ?? (typeof payload.issueKey === 'string' ? payload.issueKey : null);
  const { contracts, ledgers } = await loadContractsAndLedgers();
  const contract = findContractByKeyOrId(contracts, issueKey);
  const ledger = ledgers[contract.contractId] ?? [];
  const verification = verifyLedgerChain(ledger);
  const evaluation = evaluateContractRedlines(contract, ledger, verification);

  return {
    triggeredFor: issueKey ?? contract.jiraIssueKey,
    contractId: contract.contractId,
    verdict: evaluation.verdict,
    dealRiskScore: evaluation.dealRiskScore,
    blockerCount: evaluation.blockerCount,
    missingQuorumRoles: evaluation.quorum.missingRoles
  };
}

export async function mcpWebtriggerHandler(request: { body?: string; method?: string }) {
  if (request.method && request.method.toUpperCase() === 'GET') {
    return formatWebtriggerResponse(200, {
      service: 'clauseguard-forge-mcp',
      protocol: 'JSON-RPC 2.0 / Model Context Protocol',
      tools: [
        'evaluate_contract_redlines',
        'lookup_clause_precedents',
        'apply_fallback_clause',
        'approve_clause_exception'
      ]
    });
  }

  let parsed: Partial<McpJsonRpcRequest>;
  try {
    parsed = request.body ? (JSON.parse(request.body) as Partial<McpJsonRpcRequest>) : {};
  } catch {
    return formatWebtriggerResponse(400, {
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: request body must be valid JSON' }
    });
  }

  const { contracts, ledgers } = await loadContractsAndLedgers();
  const rpcResponse = await handleMcpJsonRpc(parsed, {
    contracts,
    ledgers,
    onPersistReceipt: async (contractId, nextLedger, postComment) => {
      await saveContractLedger(contractId, nextLedger);
      if (postComment) {
        const contract = findContractByKeyOrId(contracts, contractId);
        const verification = verifyLedgerChain(nextLedger);
        const evaluation = evaluateContractRedlines(contract, nextLedger, verification);
        await postJiraBriefComment(contract, evaluation, nextLedger, verification);
      }
    }
  });

  return formatWebtriggerResponse(200, rpcResponse);
}
