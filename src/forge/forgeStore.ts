import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';
import {
  appendSignatureReceipt,
  applyClauseStance,
  buildPrecedentGraph,
  buildSeedLedgers,
  evaluateContractRedlines,
  exportLegalBriefAdf,
  verifyLedgerChain
} from '../engine/clauseGuardEngine';
import { cloneContracts, findContractByKeyOrId } from '../engine/fixtures';
import type {
  ApprovalDecision,
  ApproverRole,
  ClauseId,
  ClauseStance,
  ContractDealRecord,
  ContractEvaluation,
  LedgerVerificationResult,
  PrecedentGraphResult,
  SignatureReceiptEntry,
  WorkspaceState
} from '../engine/types';

const KVS_CONTRACTS_KEY = 'clauseguard:contracts:v1';
const ledgerKey = (contractId: string): string => `clauseguard:ledger:${contractId}:v1`;

export async function loadContractsAndLedgers(): Promise<{
  contracts: ContractDealRecord[];
  ledgers: Record<string, SignatureReceiptEntry[]>;
}> {
  let contracts = cloneContracts();
  try {
    const stored = await kvs.get<ContractDealRecord[]>(KVS_CONTRACTS_KEY);
    if (Array.isArray(stored) && stored.length > 0) {
      contracts = stored;
    } else {
      await kvs.set(KVS_CONTRACTS_KEY, contracts);
    }
  } catch {
    // Graceful fallback when running outside Forge KVS runtime
  }

  const defaults = buildSeedLedgers(contracts);
  const ledgers: Record<string, SignatureReceiptEntry[]> = {};

  for (const contract of contracts) {
    try {
      const storedLedger = await kvs.get<SignatureReceiptEntry[]>(ledgerKey(contract.contractId));
      if (Array.isArray(storedLedger)) {
        ledgers[contract.contractId] = storedLedger;
      } else {
        ledgers[contract.contractId] = defaults[contract.contractId] ?? [];
        await kvs.set(ledgerKey(contract.contractId), ledgers[contract.contractId]);
      }
    } catch {
      ledgers[contract.contractId] = defaults[contract.contractId] ?? [];
    }
  }

  return { contracts, ledgers };
}

export async function saveContracts(contracts: ContractDealRecord[]): Promise<void> {
  try {
    await kvs.set(KVS_CONTRACTS_KEY, contracts);
  } catch {
    // Non-fatal outside Forge KVS runtime
  }
}

export async function saveContractLedger(
  contractId: string,
  ledger: SignatureReceiptEntry[]
): Promise<void> {
  try {
    await kvs.set(ledgerKey(contractId), ledger);
  } catch {
    // Non-fatal outside Forge KVS runtime
  }
}

export async function enrichFromJiraIssue(
  contract: ContractDealRecord,
  issueKey?: string | null
): Promise<ContractDealRecord> {
  if (!issueKey) return contract;
  try {
    const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}`, {
      headers: { Accept: 'application/json' }
    });
    if (!response.ok) return contract;
    const json = (await response.json()) as {
      key?: string;
      fields?: { summary?: string; project?: { key?: string } };
    };
    return {
      ...contract,
      jiraIssueKey: json.key ?? contract.jiraIssueKey,
      projectKey: json.fields?.project?.key ?? contract.projectKey
    };
  } catch {
    return contract;
  }
}

export async function postJiraBriefComment(
  contract: ContractDealRecord,
  evaluation: ContractEvaluation,
  ledger: SignatureReceiptEntry[],
  verification: LedgerVerificationResult
): Promise<boolean> {
  try {
    const adfBody = exportLegalBriefAdf(contract, evaluation, ledger, verification);
    const response = await api.asApp().requestJira(
      route`/rest/api/3/issue/${contract.jiraIssueKey}/comment`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ body: adfBody })
      }
    );
    return response.ok;
  } catch {
    return false;
  }
}

export async function buildForgeWorkspaceState(options: {
  contractOrIssueKey?: string;
  issueKey?: string | null;
  projectKey?: string | null;
}): Promise<WorkspaceState> {
  const { contracts, ledgers } = await loadContractsAndLedgers();
  const target = options.contractOrIssueKey ?? options.issueKey ?? 'MSA-2026-HEL-01';
  const baseActive = findContractByKeyOrId(contracts, target);
  const enrichedActive = await enrichFromJiraIssue(baseActive, options.issueKey);

  const resolvedContracts = contracts.map((c) =>
    c.contractId === enrichedActive.contractId ? enrichedActive : c
  );

  const evaluations: Record<string, ContractEvaluation> = {};
  const precedentGraphs: Record<string, PrecedentGraphResult> = {};
  const verifications: Record<string, LedgerVerificationResult> = {};

  for (const contract of resolvedContracts) {
    const ledger = ledgers[contract.contractId] ?? [];
    const verification = verifyLedgerChain(ledger);
    evaluations[contract.contractId] = evaluateContractRedlines(contract, ledger, verification);
    precedentGraphs[contract.contractId] = buildPrecedentGraph(contract);
    verifications[contract.contractId] = verification;
  }

  return {
    mode: 'forge-live',
    activeContractId: enrichedActive.contractId,
    activeIssueKey: options.issueKey ?? null,
    activeProjectKey: options.projectKey ?? null,
    contracts: resolvedContracts,
    evaluations,
    precedentGraphs,
    ledgers,
    verifications
  };
}

export async function persistClauseStanceUpdate(params: {
  contractId: string;
  clauseId: ClauseId;
  stance: ClauseStance;
}): Promise<WorkspaceState> {
  const { contracts } = await loadContractsAndLedgers();
  const updated = contracts.map((c) =>
    c.contractId === params.contractId
      ? applyClauseStance(c, params.clauseId, params.stance)
      : c
  );
  await saveContracts(updated);
  return buildForgeWorkspaceState({ contractOrIssueKey: params.contractId });
}

export async function persistQuorumDecision(params: {
  contractOrIssueKey: string;
  decision: ApprovalDecision;
  approverId: string;
  approverName: string;
  approverRole: ApproverRole;
  rationale: string;
  postJiraComment?: boolean;
}): Promise<{
  ok: boolean;
  error?: string;
  contract: ContractDealRecord;
  ledger: SignatureReceiptEntry[];
  verification: LedgerVerificationResult;
}> {
  const { contracts, ledgers } = await loadContractsAndLedgers();
  const contract = findContractByKeyOrId(contracts, params.contractOrIssueKey);
  const existingLedger = ledgers[contract.contractId] ?? [];
  const existingVerification = verifyLedgerChain(existingLedger);
  const evaluation = evaluateContractRedlines(contract, existingLedger, existingVerification);

  const appended = appendSignatureReceipt(contract, evaluation, existingLedger, {
    decision: params.decision,
    approverId: params.approverId,
    approverName: params.approverName,
    approverRole: params.approverRole,
    rationale: params.rationale
  });

  if (!appended.ok) {
    return {
      ok: false,
      error: appended.error,
      contract,
      ledger: existingLedger,
      verification: appended.verification
    };
  }

  await saveContractLedger(contract.contractId, appended.ledger);

  if (params.postJiraComment) {
    const nextEval = evaluateContractRedlines(contract, appended.ledger, appended.verification);
    await postJiraBriefComment(contract, nextEval, appended.ledger, appended.verification);
  }

  return {
    ok: true,
    contract,
    ledger: appended.ledger,
    verification: appended.verification
  };
}

export async function resetForgeDemoState(): Promise<WorkspaceState> {
  const freshContracts = cloneContracts();
  const freshLedgers = buildSeedLedgers(freshContracts);
  await saveContracts(freshContracts);
  for (const contract of freshContracts) {
    await saveContractLedger(contract.contractId, freshLedgers[contract.contractId] ?? []);
  }
  return buildForgeWorkspaceState({ contractOrIssueKey: freshContracts[0].contractId });
}
