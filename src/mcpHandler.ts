import {
  appendSignatureReceipt,
  applyClauseStance,
  buildPrecedentGraph,
  evaluateContractRedlines,
  verifyLedgerChain
} from './engine/clauseGuardEngine';
import { findContractByKeyOrId } from './engine/fixtures';
import type {
  ApprovalDecision,
  ApproverRole,
  ClauseId,
  ClauseStance,
  ContractDealRecord,
  McpJsonRpcRequest,
  McpJsonRpcResponse,
  McpToolDescriptor,
  SignatureReceiptEntry
} from './engine/types';

export interface McpRuntimeState {
  contracts: ContractDealRecord[];
  ledgers: Record<string, SignatureReceiptEntry[]>;
  onPersistReceipt?: (
    contractId: string,
    ledger: SignatureReceiptEntry[],
    postJiraComment?: boolean
  ) => Promise<void> | void;
}

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_TOOL_CATALOG: McpToolDescriptor[] = [
  {
    name: 'evaluate_contract_redlines',
    forgeActionKey: 'evaluate-contract-redlines',
    description:
      'Evaluates an enterprise MSA/DPA contract across all 6 commercial redline clauses (Liability Cap vs ACV, IP Indemnity symmetry, AI/Data training rights, Breach SLA, Governing Venue/T4C, Data Residency/EU SCCs) and returns Deal Risk Score, Exposure, Quorum Status, and Signature Verdict.',
    inputSchema: {
      type: 'object',
      properties: {
        contractOrIssueKey: {
          type: 'string',
          description: 'Contract ID or Jira legal deal key (e.g. MSA-2026-HEL-01 or LEGAL-614).'
        }
      },
      required: ['contractOrIssueKey']
    }
  },
  {
    name: 'lookup_clause_precedents',
    forgeActionKey: 'lookup-clause-precedents',
    description:
      'Queries Teamwork Graph customer Jira deals, historical signed fallback exceptions, Confluence legal playbook sections, and counsel approvers.',
    inputSchema: {
      type: 'object',
      properties: {
        contractOrIssueKey: {
          type: 'string',
          description: 'Contract ID or Jira legal deal key to trace Teamwork Graph precedents for.'
        },
        clauseId: {
          type: 'string',
          description:
            'Optional clause key filter (liability_cap, ip_indemnity, ai_data_rights, breach_sla, venue_termination, data_residency).'
        }
      },
      required: ['contractOrIssueKey']
    }
  },
  {
    name: 'apply_fallback_clause',
    forgeActionKey: 'apply-fallback-clause',
    description:
      'Simulates switching a specific MSA/DPA clause between counterparty_redline, approved_fallback, and corporate_standard without mutating stored state, returning before/after Deal Risk Score and Liability Exposure.',
    inputSchema: {
      type: 'object',
      properties: {
        contractOrIssueKey: {
          type: 'string',
          description: 'Contract ID or Jira legal deal key.'
        },
        clauseId: {
          type: 'string',
          description:
            'Clause key (liability_cap, ip_indemnity, ai_data_rights, breach_sla, venue_termination, data_residency).'
        },
        stance: {
          type: 'string',
          description: 'Target stance: counterparty_redline, approved_fallback, or corporate_standard.'
        }
      },
      required: ['contractOrIssueKey', 'clauseId', 'stance']
    }
  },
  {
    name: 'approve_clause_exception',
    forgeActionKey: 'approve-clause-exception',
    description:
      'Records an independent General Counsel, VP Finance, or Security Counsel quorum decision into the FIPS 180-4 SHA-256 Signature Approval Ledger while enforcing strict requester separation of duties.',
    inputSchema: {
      type: 'object',
      properties: {
        contractOrIssueKey: {
          type: 'string',
          description: 'Contract ID or Jira legal deal key.'
        },
        decision: {
          type: 'string',
          description: 'approve_exception, approve_signature, or reject_redline.'
        },
        approverId: {
          type: 'string',
          description: 'Independent Atlassian accountId of the signatory (must differ from deal requester).'
        },
        approverName: {
          type: 'string',
          description: 'Display name of the signatory.'
        },
        approverRole: {
          type: 'string',
          description: 'GENERAL_COUNSEL, VP_FINANCE, or SECURITY_COUNSEL.'
        },
        rationale: {
          type: 'string',
          description: 'Signed rationale sealed into the SHA-256 Signature Approval Ledger.'
        }
      },
      required: ['contractOrIssueKey', 'decision', 'approverId', 'approverName', 'approverRole', 'rationale']
    }
  }
];

const VALID_CLAUSE_IDS: ClauseId[] = [
  'liability_cap',
  'ip_indemnity',
  'ai_data_rights',
  'breach_sla',
  'venue_termination',
  'data_residency'
];

const VALID_STANCES: ClauseStance[] = [
  'counterparty_redline',
  'approved_fallback',
  'corporate_standard'
];

const VALID_ROLES: ApproverRole[] = ['GENERAL_COUNSEL', 'VP_FINANCE', 'SECURITY_COUNSEL'];

const VALID_DECISIONS: ApprovalDecision[] = [
  'approve_exception',
  'approve_signature',
  'reject_redline'
];

function normalizeToolName(raw: string): string {
  return raw.trim().toLowerCase().replace(/-/g, '_');
}

export async function dispatchClauseGuardTool(
  rawToolName: string,
  args: Record<string, unknown>,
  state: McpRuntimeState
): Promise<{
  ok: boolean;
  tool: string;
  summary: string;
  data: Record<string, unknown>;
  reasoningTrace: string[];
}> {
  const tool = normalizeToolName(rawToolName);
  const contractKey = String(args.contractOrIssueKey ?? args.contractId ?? 'MSA-2026-HEL-01');
  const contract = findContractByKeyOrId(state.contracts, contractKey);
  const ledger = state.ledgers[contract.contractId] ?? [];
  const verification = verifyLedgerChain(ledger);

  if (tool === 'evaluate_contract_redlines') {
    const evaluation = evaluateContractRedlines(contract, ledger, verification);
    return {
      ok: true,
      tool,
      summary: `${contract.jiraIssueKey} (${contract.counterpartyName}): ${evaluation.verdict} — Risk ${evaluation.dealRiskScore}/100, ${evaluation.blockerCount} blockers, ${evaluation.escalationCount} fallbacks, Exposure ${evaluation.exposureSummary}.`,
      data: {
        contractId: contract.contractId,
        jiraIssueKey: contract.jiraIssueKey,
        counterpartyName: contract.counterpartyName,
        evaluation,
        ledgerVerification: verification
      },
      reasoningTrace: [
        `Loaded ${contract.contractId} (${contract.jiraIssueKey}) for ${contract.counterpartyName} ($${contract.acvUsd.toLocaleString('en-US')} ACV).`,
        `Evaluated 6 deterministic playbook clauses (§ 8.1, § 9.2, § 5.4, § 7.3, § 12.1, § 6.2).`,
        `Computed Deal Risk Score ${evaluation.dealRiskScore}/100 and aggregate exposure ${evaluation.exposureSummary}.`,
        `Checked counsel quorum: satisfied [${evaluation.quorum.satisfiedRoles.join(', ') || 'none'}] vs required [${evaluation.quorum.requiredRoles.join(', ') || 'none'}].`,
        `Verified FIPS 180-4 SHA-256 ledger (${verification.entriesChecked} entries, valid=${verification.valid}) -> Verdict ${evaluation.verdict}.`
      ]
    };
  }

  if (tool === 'lookup_clause_precedents') {
    const rawClause = typeof args.clauseId === 'string' && args.clauseId.trim() ? args.clauseId.trim() : null;
    const clauseFilter = rawClause && VALID_CLAUSE_IDS.includes(rawClause as ClauseId)
      ? (rawClause as ClauseId)
      : null;
    const graph = buildPrecedentGraph(contract, clauseFilter);
    return {
      ok: true,
      tool,
      summary: graph.summary,
      data: {
        contractId: contract.contractId,
        jiraIssueKey: contract.jiraIssueKey,
        precedentGraph: graph
      },
      reasoningTrace: [
        `Resolved Teamwork Graph contract root ${contract.contractUrn} (${contract.jiraIssueKey}).`,
        `Applied clause filter: ${clauseFilter ?? 'ALL_CLAUSES'}.`,
        `Traversed ${graph.precedents.length} historical signed enterprise Jira deal precedents.`,
        `Linked ${graph.nodes.filter((n) => n.kind === 'CONFLUENCE_PLAYBOOK').length} Confluence corporate legal playbook pages.`,
        `Mapped ${graph.nodes.filter((n) => n.kind === 'COUNSEL_APPROVER').length} counsel quorum approver nodes.`
      ]
    };
  }

  if (tool === 'apply_fallback_clause') {
    const clauseId = String(args.clauseId ?? 'liability_cap') as ClauseId;
    const stance = String(args.stance ?? 'approved_fallback') as ClauseStance;
    if (!VALID_CLAUSE_IDS.includes(clauseId)) {
      return {
        ok: false,
        tool,
        summary: `Unsupported clauseId "${clauseId}".`,
        data: { error: `Invalid clauseId "${clauseId}". Expected one of: ${VALID_CLAUSE_IDS.join(', ')}` },
        reasoningTrace: [`Rejected unknown clause identifier "${clauseId}".`]
      };
    }
    if (!VALID_STANCES.includes(stance)) {
      return {
        ok: false,
        tool,
        summary: `Unsupported stance "${stance}".`,
        data: { error: `Invalid stance "${stance}". Expected one of: ${VALID_STANCES.join(', ')}` },
        reasoningTrace: [`Rejected unknown clause stance "${stance}".`]
      };
    }

    const beforeEval = evaluateContractRedlines(contract, ledger, verification);
    const simulatedContract = applyClauseStance(contract, clauseId, stance);
    const afterEval = evaluateContractRedlines(simulatedContract, ledger, verification);
    const updatedClause = afterEval.clauseResults.find((c) => c.clauseId === clauseId)!;

    return {
      ok: true,
      tool,
      summary: `Simulated ${updatedClause.sectionRef} (${clauseId}) -> ${stance}: Risk ${beforeEval.dealRiskScore} -> ${afterEval.dealRiskScore} (${afterEval.dealRiskScore - beforeEval.dealRiskScore >= 0 ? '+' : ''}${afterEval.dealRiskScore - beforeEval.dealRiskScore}), Verdict ${beforeEval.verdict} -> ${afterEval.verdict}.`,
      data: {
        contractId: contract.contractId,
        jiraIssueKey: contract.jiraIssueKey,
        clauseId,
        stance,
        before: {
          dealRiskScore: beforeEval.dealRiskScore,
          blockerCount: beforeEval.blockerCount,
          exposureSummary: beforeEval.exposureSummary,
          verdict: beforeEval.verdict
        },
        after: {
          dealRiskScore: afterEval.dealRiskScore,
          blockerCount: afterEval.blockerCount,
          exposureSummary: afterEval.exposureSummary,
          verdict: afterEval.verdict,
          clauseEvaluation: updatedClause
        }
      },
      reasoningTrace: [
        `Cloned ${contract.contractId} non-destructively for What-If clause simulation.`,
        `Switched ${updatedClause.sectionRef} ${updatedClause.title} to "${stance}".`,
        `Recomputed Deal Risk Score: ${beforeEval.dealRiskScore}/100 -> ${afterEval.dealRiskScore}/100.`,
        `Recomputed Financial Exposure: ${beforeEval.exposureSummary} -> ${afterEval.exposureSummary}.`,
        `Projected Signature Gate Verdict: ${afterEval.verdict}.`
      ]
    };
  }

  if (tool === 'approve_clause_exception') {
    const decision = String(args.decision ?? 'approve_exception') as ApprovalDecision;
    const approverRole = String(args.approverRole ?? 'GENERAL_COUNSEL') as ApproverRole;
    if (!VALID_DECISIONS.includes(decision)) {
      return {
        ok: false,
        tool,
        summary: `Invalid decision "${decision}".`,
        data: { error: `Decision must be one of: ${VALID_DECISIONS.join(', ')}` },
        reasoningTrace: [`Rejected invalid approval decision "${decision}".`]
      };
    }
    if (!VALID_ROLES.includes(approverRole)) {
      return {
        ok: false,
        tool,
        summary: `Invalid approverRole "${approverRole}".`,
        data: { error: `approverRole must be one of: ${VALID_ROLES.join(', ')}` },
        reasoningTrace: [`Rejected invalid counsel role "${approverRole}".`]
      };
    }

    const beforeEval = evaluateContractRedlines(contract, ledger, verification);
    const appended = appendSignatureReceipt(contract, beforeEval, ledger, {
      decision,
      approverId: String(args.approverId ?? ''),
      approverName: String(args.approverName ?? ''),
      approverRole,
      rationale: String(args.rationale ?? '')
    });

    if (!appended.ok) {
      return {
        ok: false,
        tool,
        summary: appended.error ?? 'Signature approval rejected by governance policy.',
        data: {
          error: appended.error,
          contractId: contract.contractId,
          verdict: beforeEval.verdict
        },
        reasoningTrace: [
          `Evaluated quorum request by ${String(args.approverName ?? 'unknown')} (${approverRole}).`,
          `Blocked by ClauseGuard governance policy: ${appended.error ?? 'Policy guard triggered'}.`
        ]
      };
    }

    state.ledgers[contract.contractId] = appended.ledger;
    if (state.onPersistReceipt) {
      await state.onPersistReceipt(
        contract.contractId,
        appended.ledger,
        Boolean(args.postJiraComment)
      );
    }

    const afterEval = evaluateContractRedlines(contract, appended.ledger, appended.verification);
    return {
      ok: true,
      tool,
      summary: `Sealed receipt ${appended.entry!.receiptId} (${approverRole} · ${decision}) — SHA-256 ${appended.entry!.receiptHash.slice(0, 14)}… -> Verdict ${afterEval.verdict}.`,
      data: {
        contractId: contract.contractId,
        jiraIssueKey: contract.jiraIssueKey,
        receipt: appended.entry,
        ledgerVerification: appended.verification,
        evaluation: afterEval
      },
      reasoningTrace: [
        `Validated separation of duties: signatory ${appended.entry!.approverId} != requester ${contract.requester.accountId}.`,
        `Verified hash-chain link to previousHash ${appended.entry!.previousHash.slice(0, 12)}….`,
        `Computed FIPS 180-4 SHA-256 receipt digest ${appended.entry!.receiptHash.slice(0, 16)}….`,
        `Updated counsel quorum: satisfied [${afterEval.quorum.satisfiedRoles.join(', ') || 'none'}], missing [${afterEval.quorum.missingRoles.join(', ') || 'none'}].`,
        `Recomputed Signature Gate Verdict: ${afterEval.verdict}.`
      ]
    };
  }

  return {
    ok: false,
    tool,
    summary: `Unknown MCP tool "${rawToolName}".`,
    data: {
      error: `Unknown tool "${rawToolName}". Available tools: ${MCP_TOOL_CATALOG.map((t) => t.name).join(', ')}`
    },
    reasoningTrace: [`Rejected unknown MCP tool call "${rawToolName}".`]
  };
}

export async function handleMcpJsonRpc(
  request: Partial<McpJsonRpcRequest>,
  state: McpRuntimeState
): Promise<McpJsonRpcResponse> {
  const id = request.id ?? null;
  if (request.jsonrpc !== '2.0' || !request.method) {
    return {
      jsonrpc: '2.0',
      id,
      error: {
        code: -32600,
        message: 'Invalid JSON-RPC 2.0 request envelope'
      }
    };
  }

  if (request.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: MCP_PROTOCOL_VERSION,
        serverInfo: {
          name: 'clauseguard-forge-mcp',
          version: '1.0.0'
        },
        capabilities: {
          tools: { listChanged: false }
        }
      }
    };
  }

  if (request.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: MCP_TOOL_CATALOG
      }
    };
  }

  if (request.method === 'tools/call') {
    const params = request.params ?? {};
    const toolName = typeof params.name === 'string' ? params.name : '';
    const args =
      params.arguments && typeof params.arguments === 'object'
        ? (params.arguments as Record<string, unknown>)
        : {};

    if (!toolName) {
      return {
        jsonrpc: '2.0',
        id,
        error: {
          code: -32602,
          message: 'Missing required params.name for tools/call'
        }
      };
    }

    const output = await dispatchClauseGuardTool(toolName, args, state);
    return {
      jsonrpc: '2.0',
      id,
      result: {
        isError: !output.ok,
        content: [
          {
            type: 'text',
            text: output.summary
          }
        ],
        structuredContent: output
      }
    };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: {
      code: -32601,
      message: `Method not found: ${String(request.method)}`
    }
  };
}

export function formatWebtriggerResponse(statusCode: number, payload: unknown) {
  return {
    statusCode,
    headers: {
      'Content-Type': ['application/json; charset=utf-8']
    },
    body: JSON.stringify(payload)
  };
}
