import Resolver from '@forge/resolver';
import type {
  ApprovalDecision,
  ApproverRole,
  ClauseId,
  ClauseStance,
  McpJsonRpcRequest
} from './engine/types';
import {
  buildForgeWorkspaceState,
  loadContractsAndLedgers,
  persistClauseStanceUpdate,
  persistQuorumDecision,
  resetForgeDemoState,
  saveContractLedger
} from './forge/forgeStore';
import { handleMcpJsonRpc } from './mcpHandler';

interface ResolverContext {
  extension?: {
    issue?: { key?: string };
    project?: { key?: string };
  };
}

const resolver = new Resolver();

resolver.define('getWorkspaceState', async (req) => {
  const payload = (req.payload ?? {}) as { contractOrIssueKey?: string };
  const ctx = (req.context ?? {}) as ResolverContext;
  return buildForgeWorkspaceState({
    contractOrIssueKey: payload.contractOrIssueKey,
    issueKey: ctx.extension?.issue?.key ?? null,
    projectKey: ctx.extension?.project?.key ?? null
  });
});

resolver.define('updateClauseStance', async (req) => {
  const payload = (req.payload ?? {}) as {
    contractId: string;
    clauseId: ClauseId;
    stance: ClauseStance;
  };
  return persistClauseStanceUpdate({
    contractId: payload.contractId,
    clauseId: payload.clauseId,
    stance: payload.stance
  });
});

resolver.define('recordQuorumDecision', async (req) => {
  const payload = (req.payload ?? {}) as {
    contractOrIssueKey: string;
    decision: ApprovalDecision;
    approverId: string;
    approverName: string;
    approverRole: ApproverRole;
    rationale: string;
    postJiraComment?: boolean;
  };
  const result = await persistQuorumDecision(payload);
  const workspace = await buildForgeWorkspaceState({
    contractOrIssueKey: result.contract.contractId
  });
  return {
    ok: result.ok,
    error: result.error,
    workspace
  };
});

resolver.define('invokeMcpRpc', async (req) => {
  const rpcRequest = (req.payload ?? {}) as Partial<McpJsonRpcRequest>;
  const { contracts, ledgers } = await loadContractsAndLedgers();
  const response = await handleMcpJsonRpc(rpcRequest, {
    contracts,
    ledgers,
    onPersistReceipt: async (contractId, nextLedger) => {
      await saveContractLedger(contractId, nextLedger);
    }
  });
  const workspace = await buildForgeWorkspaceState({});
  return { response, workspace };
});

resolver.define('resetDemoState', async () => {
  return resetForgeDemoState();
});

export const handler = resolver.getDefinitions();

export {
  applyFallbackClauseAction,
  approveClauseExceptionAction,
  evaluateContractRedlinesAction,
  lookupClausePrecedentsAction,
  mcpWebtriggerHandler,
  onJiraIssueUpdated
} from './rovoActions';
