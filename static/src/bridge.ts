import {
  appendSignatureReceipt,
  applyAllApprovedFallbacks,
  applyClauseStance,
  buildPrecedentGraph,
  buildSeedLedgers,
  evaluateContractRedlines,
  tamperLedgerForDrill,
  verifyLedgerChain
} from '../../src/engine/clauseGuardEngine';
import { cloneContracts, findContractByKeyOrId } from '../../src/engine/fixtures';
import { handleMcpJsonRpc } from '../../src/mcpHandler';
import type {
  ApprovalDecision,
  ApproverRole,
  ClauseId,
  ClauseStance,
  ContractDealRecord,
  ContractEvaluation,
  LedgerVerificationResult,
  McpJsonRpcRequest,
  McpJsonRpcResponse,
  PrecedentGraphResult,
  SignatureReceiptEntry,
  WorkspaceState
} from '../../src/engine/types';

function isRunningInsideForgeIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top && Boolean((window as unknown as { __bridge?: unknown }).__bridge);
  } catch {
    return true;
  }
}

async function invokeForge<T>(functionKey: string, payload?: Record<string, unknown>): Promise<T> {
  const { invoke } = await import('@forge/bridge');
  const raw = (await invoke<T>(functionKey, payload)) as unknown;
  if (raw && typeof raw === 'object' && 'body' in (raw as Record<string, unknown>)) {
    return (raw as { body: T }).body;
  }
  return raw as T;
}

export function buildStandaloneWorkspace(
  contracts: ContractDealRecord[],
  ledgers: Record<string, SignatureReceiptEntry[]>,
  activeContractId?: string
): WorkspaceState {
  const active = findContractByKeyOrId(contracts, activeContractId ?? contracts[0]?.contractId);
  const evaluations: Record<string, ContractEvaluation> = {};
  const precedentGraphs: Record<string, PrecedentGraphResult> = {};
  const verifications: Record<string, LedgerVerificationResult> = {};

  for (const contract of contracts) {
    const ledger = ledgers[contract.contractId] ?? [];
    const verification = verifyLedgerChain(ledger);
    evaluations[contract.contractId] = evaluateContractRedlines(contract, ledger, verification);
    precedentGraphs[contract.contractId] = buildPrecedentGraph(contract);
    verifications[contract.contractId] = verification;
  }

  return {
    mode: 'standalone-demo',
    activeContractId: active.contractId,
    activeIssueKey: active.jiraIssueKey,
    activeProjectKey: active.projectKey,
    contracts,
    evaluations,
    precedentGraphs,
    ledgers,
    verifications
  };
}

export function createInitialStandaloneState(): WorkspaceState {
  const contracts = cloneContracts();
  const ledgers = buildSeedLedgers(contracts);
  return buildStandaloneWorkspace(contracts, ledgers, contracts[0].contractId);
}

export async function loadInitialWorkspace(): Promise<WorkspaceState> {
  if (isRunningInsideForgeIframe()) {
    try {
      const state = await invokeForge<WorkspaceState>('getWorkspaceState', {});
      if (state && Array.isArray(state.contracts) && state.contracts.length > 0) {
        return state;
      }
    } catch {
      // Fallback cleanly to standalone mode when bridge is unavailable
    }
  }
  return createInitialStandaloneState();
}

export async function updateClauseStanceBridge(
  current: WorkspaceState,
  contractId: string,
  clauseId: ClauseId,
  stance: ClauseStance
): Promise<WorkspaceState> {
  if (current.mode === 'forge-live') {
    try {
      return await invokeForge<WorkspaceState>('updateClauseStance', { contractId, clauseId, stance });
    } catch {
      // Fall back to deterministic local update
    }
  }
  const nextContracts = current.contracts.map((c) =>
    c.contractId === contractId ? applyClauseStance(c, clauseId, stance) : c
  );
  return buildStandaloneWorkspace(nextContracts, current.ledgers, contractId);
}

export async function applyAllFallbacksBridge(
  current: WorkspaceState,
  contractId: string
): Promise<WorkspaceState> {
  const target = current.contracts.find((c) => c.contractId === contractId);
  if (!target) return current;

  if (current.mode === 'forge-live') {
    let nextState = current;
    for (const clause of target.clauses) {
      if (clause.stance === 'counterparty_redline') {
        nextState = await updateClauseStanceBridge(
          nextState,
          contractId,
          clause.clauseId,
          'approved_fallback'
        );
      }
    }
    return nextState;
  }

  const nextContracts = current.contracts.map((c) =>
    c.contractId === contractId ? applyAllApprovedFallbacks(c) : c
  );
  return buildStandaloneWorkspace(nextContracts, current.ledgers, contractId);
}

export async function recordQuorumDecisionBridge(
  current: WorkspaceState,
  payload: {
    contractId: string;
    decision: ApprovalDecision;
    approverId: string;
    approverName: string;
    approverRole: ApproverRole;
    rationale: string;
    postJiraComment?: boolean;
  }
): Promise<{ ok: boolean; error?: string; workspace: WorkspaceState }> {
  if (current.mode === 'forge-live') {
    try {
      const res = await invokeForge<{ ok: boolean; error?: string; workspace: WorkspaceState }>(
        'recordQuorumDecision',
        {
          contractOrIssueKey: payload.contractId,
          decision: payload.decision,
          approverId: payload.approverId,
          approverName: payload.approverName,
          approverRole: payload.approverRole,
          rationale: payload.rationale,
          postJiraComment: payload.postJiraComment
        }
      );
      if (res && res.workspace) return res;
    } catch {
      // Fall back to deterministic local append
    }
  }

  const contract = findContractByKeyOrId(current.contracts, payload.contractId);
  const existingLedger = current.ledgers[contract.contractId] ?? [];
  const evaluation = current.evaluations[contract.contractId];
  const appended = appendSignatureReceipt(contract, evaluation, existingLedger, {
    decision: payload.decision,
    approverId: payload.approverId,
    approverName: payload.approverName,
    approverRole: payload.approverRole,
    rationale: payload.rationale
  });

  if (!appended.ok) {
    return {
      ok: false,
      error: appended.error,
      workspace: current
    };
  }

  const nextLedgers = {
    ...current.ledgers,
    [contract.contractId]: appended.ledger
  };
  return {
    ok: true,
    workspace: buildStandaloneWorkspace(current.contracts, nextLedgers, contract.contractId)
  };
}

export async function invokeMcpRpcBridge(
  current: WorkspaceState,
  rpcRequest: Partial<McpJsonRpcRequest>
): Promise<{ response: McpJsonRpcResponse; workspace: WorkspaceState }> {
  if (current.mode === 'forge-live') {
    try {
      const res = await invokeForge<{ response: McpJsonRpcResponse; workspace: WorkspaceState }>(
        'invokeMcpRpc',
        rpcRequest as Record<string, unknown>
      );
      if (res && res.response) return res;
    } catch {
      // Fall back to deterministic local RPC
    }
  }

  const clonedLedgers: Record<string, SignatureReceiptEntry[]> = { ...current.ledgers };
  const response = await handleMcpJsonRpc(rpcRequest, {
    contracts: current.contracts,
    ledgers: clonedLedgers
  });
  const workspace = buildStandaloneWorkspace(
    current.contracts,
    clonedLedgers,
    current.activeContractId
  );
  return { response, workspace };
}

export function runTamperDrillLocal(
  current: WorkspaceState,
  contractId: string
): WorkspaceState {
  const ledger = current.ledgers[contractId] ?? [];
  const tampered = tamperLedgerForDrill(ledger);
  return buildStandaloneWorkspace(
    current.contracts,
    { ...current.ledgers, [contractId]: tampered },
    contractId
  );
}

export async function resetWorkspaceBridge(current: WorkspaceState): Promise<WorkspaceState> {
  if (current.mode === 'forge-live') {
    try {
      const state = await invokeForge<WorkspaceState>('resetDemoState', {});
      if (state && state.contracts) return state;
    } catch {
      // Fallback
    }
  }
  return createInitialStandaloneState();
}
