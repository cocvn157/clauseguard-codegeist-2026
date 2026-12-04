import { canonicalJson, sha256Hex } from './sha256';
import { COUNSEL_DIRECTORY } from './fixtures';
import type {
  ApprovalDecision,
  ApproverRole,
  ClauseEvaluationResult,
  ClauseId,
  ClauseRedlineSpec,
  ClauseStance,
  ContractDealRecord,
  ContractEvaluation,
  LedgerVerificationResult,
  PrecedentGraphEdge,
  PrecedentGraphNode,
  PrecedentGraphResult,
  SignatureCertificate,
  SignatureReceiptEntry
} from './types';

export const GENESIS_HASH = '0'.repeat(64);

const ROLE_ORDER: ApproverRole[] = ['GENERAL_COUNSEL', 'VP_FINANCE', 'SECURITY_COUNSEL'];

function sortRoles(roles: Iterable<ApproverRole>): ApproverRole[] {
  const set = new Set<ApproverRole>(roles);
  return ROLE_ORDER.filter((role) => set.has(role));
}

export function formatUsd(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function getActiveClauseText(clause: ClauseRedlineSpec): string {
  if (clause.stance === 'corporate_standard') return clause.corporateStandardText;
  if (clause.stance === 'approved_fallback') return clause.approvedFallbackText;
  return clause.counterpartyRedlineText;
}

export function evaluateClause(
  clause: ClauseRedlineSpec,
  acvUsd: number
): ClauseEvaluationResult {
  const metrics = clause.metricsByStance[clause.stance];
  const activeText = getActiveClauseText(clause);

  switch (clause.clauseId) {
    case 'liability_cap': {
      const cap = metrics.liabilityCapMultiple;
      const superCap = metrics.superCapMultiple;
      if (cap === null || cap === undefined || cap > 3.0) {
        const isUncapped = cap === null || cap === undefined;
        const exposureUsd = isUncapped ? null : Math.round(cap * acvUsd);
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'BLOCKER',
          riskPoints: 28,
          exposureUsd,
          exposureLabel: isUncapped
            ? 'Uncapped liability (∞)'
            : `${cap.toFixed(1)}x ACV (${formatUsd(exposureUsd!)})`,
          policyTrigger: isUncapped
            ? 'Uncapped direct/consequential liability violates Corporate Cap Ceiling (max 2.0x ACV general / 3.0x super-cap)'
            : `Counterparty cap ${cap.toFixed(1)}x ACV exceeds 3.0x super-cap policy limit`,
          remediationAction: 'Counter with Approved Fallback (2.0x ACV general / 3.0x ACV Data+IP super-cap)',
          requiredRoles: ['GENERAL_COUNSEL', 'VP_FINANCE'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      if (clause.stance === 'approved_fallback' || cap > 1.0) {
        const effectiveMult = superCap ?? cap;
        const exposureUsd = Math.round(effectiveMult * acvUsd);
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'ESCALATE',
          riskPoints: 10,
          exposureUsd,
          exposureLabel: `${cap.toFixed(1)}x / ${effectiveMult.toFixed(1)}x ACV (${formatUsd(exposureUsd)})`,
          policyTrigger: `Tier-1 fallback (${cap.toFixed(1)}x general / ${effectiveMult.toFixed(1)}x super-cap) requires GC + VP Finance quorum`,
          remediationAction: 'Obtain independent General Counsel + VP Finance sign-off',
          requiredRoles: ['GENERAL_COUNSEL', 'VP_FINANCE'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      const stdExposure = Math.round((superCap ?? cap) * acvUsd);
      return {
        clauseId: clause.clauseId,
        sectionRef: clause.sectionRef,
        title: clause.title,
        stance: clause.stance,
        severity: 'CLEARED',
        riskPoints: 0,
        exposureUsd: stdExposure,
        exposureLabel: `${cap.toFixed(1)}x / ${(superCap ?? cap).toFixed(1)}x ACV (${formatUsd(stdExposure)})`,
        policyTrigger: 'Aligned with Corporate Standard 1.0x ACV general cap',
        remediationAction: 'No exception required',
        requiredRoles: [],
        playbookPageId: clause.playbookPageId,
        playbookSection: clause.playbookSection,
        activeText,
        activeMetrics: metrics
      };
    }

    case 'ip_indemnity': {
      if (!metrics.ipIndemnityMutual) {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'BLOCKER',
          riskPoints: 18,
          exposureUsd: Math.round(acvUsd * 2.5),
          exposureLabel: 'Non-mutual vendor defense',
          policyTrigger: 'One-way vendor IP indemnity strips reciprocal Customer Data protection and combination carve-outs',
          remediationAction: 'Restore Mutual IP Indemnity via Approved Fallback or Corporate Standard',
          requiredRoles: ['GENERAL_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      if (clause.stance === 'approved_fallback') {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'ESCALATE',
          riskPoints: 6,
          exposureUsd: Math.round(acvUsd * 3.0),
          exposureLabel: 'Mutual (3.0x super-cap)',
          policyTrigger: 'Mutual IP indemnity tied to 3.0x super-cap requires General Counsel confirmation',
          remediationAction: 'Record General Counsel quorum approval',
          requiredRoles: ['GENERAL_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      return {
        clauseId: clause.clauseId,
        sectionRef: clause.sectionRef,
        title: clause.title,
        stance: clause.stance,
        severity: 'CLEARED',
        riskPoints: 0,
        exposureUsd: Math.round(acvUsd * 2.0),
        exposureLabel: 'Mutual standard',
        policyTrigger: 'Standard mutual IP indemnification with combination carve-outs',
        remediationAction: 'No exception required',
        requiredRoles: [],
        playbookPageId: clause.playbookPageId,
        playbookSection: clause.playbookSection,
        activeText,
        activeMetrics: metrics
      };
    }

    case 'ai_data_rights': {
      if (metrics.aiTrainingAllowed || metrics.unilateralPublicity) {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'BLOCKER',
          riskPoints: 20,
          exposureUsd: Math.round(acvUsd * 2.0),
          exposureLabel: 'AI training + publicity breach',
          policyTrigger: 'Unilateral AI training license or unapproved security-audit publicity violates AI Trust Policy § 5.4',
          remediationAction: 'Revert to Corporate Standard zero-training clause or telemetry-only Approved Fallback',
          requiredRoles: ['GENERAL_COUNSEL', 'SECURITY_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      if (clause.stance === 'approved_fallback') {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'ESCALATE',
          riskPoints: 5,
          exposureUsd: 0,
          exposureLabel: 'Zero LLM training / telemetry only',
          policyTrigger: 'De-identified telemetry fallback requires Security Counsel attestation',
          remediationAction: 'Record Security Counsel sign-off',
          requiredRoles: ['SECURITY_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      return {
        clauseId: clause.clauseId,
        sectionRef: clause.sectionRef,
        title: clause.title,
        stance: clause.stance,
        severity: 'CLEARED',
        riskPoints: 0,
        exposureUsd: 0,
        exposureLabel: 'Zero training / mutual logo',
        policyTrigger: 'Aligned with strict Zero AI Training & Mutual Publicity Policy',
        remediationAction: 'No exception required',
        requiredRoles: [],
        playbookPageId: clause.playbookPageId,
        playbookSection: clause.playbookSection,
        activeText,
        activeMetrics: metrics
      };
    }

    case 'breach_sla': {
      const hours = metrics.breachNoticeHours ?? 72;
      if (hours < 24) {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'BLOCKER',
          riskPoints: 16,
          exposureUsd: Math.round(acvUsd * 1.5),
          exposureLabel: `${hours}h unconfirmed SLA`,
          policyTrigger: `${hours}-hour breach notification falls below mandatory 24-hour operational floor`,
          remediationAction: 'Move to 36h post-confirmation Approved Fallback or 72h Corporate Standard',
          requiredRoles: ['SECURITY_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      if (hours < 48 || clause.stance === 'approved_fallback') {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'ESCALATE',
          riskPoints: 5,
          exposureUsd: 0,
          exposureLabel: `${hours}h confirmed SLA`,
          policyTrigger: `${hours}-hour post-confirmation notice requires Security Counsel approval`,
          remediationAction: 'Record Security Counsel quorum approval',
          requiredRoles: ['SECURITY_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      return {
        clauseId: clause.clauseId,
        sectionRef: clause.sectionRef,
        title: clause.title,
        stance: clause.stance,
        severity: 'CLEARED',
        riskPoints: 0,
        exposureUsd: 0,
        exposureLabel: `${hours}h confirmed SLA`,
        policyTrigger: 'Aligned with 72-hour GDPR / SOC2 Incident Response Standard',
        remediationAction: 'No exception required',
        requiredRoles: [],
        playbookPageId: clause.playbookPageId,
        playbookSection: clause.playbookSection,
        activeText,
        activeMetrics: metrics
      };
    }

    case 'venue_termination': {
      const t4cDays = metrics.terminationForConvenienceDays ?? null;
      if (t4cDays !== null && t4cDays <= 60) {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'BLOCKER',
          riskPoints: 12,
          exposureUsd: Math.round(acvUsd),
          exposureLabel: `${t4cDays}d T4C + ${metrics.governingVenue ?? 'Non-std forum'}`,
          policyTrigger: `${t4cDays}-day unilateral Termination for Convenience breaks ASC 606 multi-year RPO recognition`,
          remediationAction: 'Remove T4C via Approved Fallback (NY AAA + 24m committed term) or Corporate Standard',
          requiredRoles: ['GENERAL_COUNSEL', 'VP_FINANCE'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      if (clause.stance === 'approved_fallback') {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'ESCALATE',
          riskPoints: 4,
          exposureUsd: 0,
          exposureLabel: `${metrics.governingVenue ?? 'NY AAA'} / no T4C`,
          policyTrigger: 'Non-Delaware arbitration venue (NY AAA) requires General Counsel review',
          remediationAction: 'Record General Counsel sign-off',
          requiredRoles: ['GENERAL_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      return {
        clauseId: clause.clauseId,
        sectionRef: clause.sectionRef,
        title: clause.title,
        stance: clause.stance,
        severity: 'CLEARED',
        riskPoints: 0,
        exposureUsd: 0,
        exposureLabel: `${metrics.governingVenue ?? 'Delaware'} / committed`,
        policyTrigger: 'Delaware governing law with committed non-cancelable term',
        remediationAction: 'No exception required',
        requiredRoles: [],
        playbookPageId: clause.playbookPageId,
        playbookSection: clause.playbookSection,
        activeText,
        activeMetrics: metrics
      };
    }

    case 'data_residency': {
      if (!metrics.euScc2021Included || !metrics.approvedDataResidency) {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'BLOCKER',
          riskPoints: 14,
          exposureUsd: Math.round(acvUsd * 2.0),
          exposureLabel: 'Missing 2021 EU SCCs / physical audit',
          policyTrigger: 'Removing EU 2021 SCC Module 2 or mandating bare-metal physical audits violates Global Privacy Policy § 6.2',
          remediationAction: 'Restore EU-Frankfurt logical pinning + 2021 SCCs + SOC2 audit report fallback',
          requiredRoles: ['GENERAL_COUNSEL', 'SECURITY_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      if (clause.stance === 'approved_fallback') {
        return {
          clauseId: clause.clauseId,
          sectionRef: clause.sectionRef,
          title: clause.title,
          stance: clause.stance,
          severity: 'ESCALATE',
          riskPoints: 4,
          exposureUsd: 0,
          exposureLabel: 'EU SCCs + 30d objection',
          policyTrigger: 'Custom sub-processor objection notice requires Security Counsel confirmation',
          remediationAction: 'Record Security Counsel quorum approval',
          requiredRoles: ['SECURITY_COUNSEL'],
          playbookPageId: clause.playbookPageId,
          playbookSection: clause.playbookSection,
          activeText,
          activeMetrics: metrics
        };
      }
      return {
        clauseId: clause.clauseId,
        sectionRef: clause.sectionRef,
        title: clause.title,
        stance: clause.stance,
        severity: 'CLEARED',
        riskPoints: 0,
        exposureUsd: 0,
        exposureLabel: 'EU-Frankfurt + 2021 SCCs',
        policyTrigger: 'Aligned with Global Privacy & EU 2021 SCC Module 2 Standard',
        remediationAction: 'No exception required',
        requiredRoles: [],
        playbookPageId: clause.playbookPageId,
        playbookSection: clause.playbookSection,
        activeText,
        activeMetrics: metrics
      };
    }
  }
}

export function buildStanceSnapshot(contract: ContractDealRecord): Record<ClauseId, ClauseStance> {
  const snapshot = {} as Record<ClauseId, ClauseStance>;
  for (const clause of contract.clauses) {
    snapshot[clause.clauseId] = clause.stance;
  }
  return snapshot;
}

export function computeReceiptHash(
  entry: Omit<SignatureReceiptEntry, 'receiptHash'>
): string {
  return sha256Hex(canonicalJson(entry));
}

export function verifyLedgerChain(ledger: SignatureReceiptEntry[]): LedgerVerificationResult {
  if (ledger.length === 0) {
    return {
      valid: true,
      entriesChecked: 0,
      brokenAtSeq: null,
      reason: 'Ledger initialized (0 entries)',
      headHash: GENESIS_HASH
    };
  }

  let expectedPrevious = GENESIS_HASH;
  for (let i = 0; i < ledger.length; i += 1) {
    const entry = ledger[i];
    if (entry.seq !== i + 1) {
      return {
        valid: false,
        entriesChecked: i + 1,
        brokenAtSeq: entry.seq,
        reason: `Sequence mismatch at index ${i}: expected seq ${i + 1}, got ${entry.seq}`,
        headHash: ledger[ledger.length - 1].receiptHash
      };
    }
    if (entry.previousHash !== expectedPrevious) {
      return {
        valid: false,
        entriesChecked: i + 1,
        brokenAtSeq: entry.seq,
        reason: `Broken chain link at seq #${entry.seq}: previousHash does not match prior receipt digest`,
        headHash: ledger[ledger.length - 1].receiptHash
      };
    }
    const { receiptHash, ...payload } = entry;
    const recomputed = computeReceiptHash(payload);
    if (recomputed !== receiptHash) {
      return {
        valid: false,
        entriesChecked: i + 1,
        brokenAtSeq: entry.seq,
        reason: `SHA-256 digest mismatch at seq #${entry.seq}: receipt payload was altered after sealing`,
        headHash: ledger[ledger.length - 1].receiptHash
      };
    }
    expectedPrevious = receiptHash;
  }

  return {
    valid: true,
    entriesChecked: ledger.length,
    brokenAtSeq: null,
    reason: `All ${ledger.length} FIPS 180-4 SHA-256 signature receipts verified intact`,
    headHash: ledger[ledger.length - 1].receiptHash
  };
}

export function evaluateContractRedlines(
  contract: ContractDealRecord,
  ledger: SignatureReceiptEntry[] = [],
  verification?: LedgerVerificationResult
): ContractEvaluation {
  const verified = verification ?? verifyLedgerChain(ledger);
  const clauseResults = contract.clauses.map((clause) =>
    evaluateClause(clause, contract.acvUsd)
  );

  const rawScore = clauseResults.reduce((acc, item) => acc + item.riskPoints, 0);
  const dealRiskScore = Math.min(100, Math.max(0, rawScore));

  const blockerCount = clauseResults.filter((c) => c.severity === 'BLOCKER').length;
  const escalationCount = clauseResults.filter((c) => c.severity === 'ESCALATE').length;
  const clearedCount = clauseResults.filter((c) => c.severity === 'CLEARED').length;

  const liabilityClause = clauseResults.find((c) => c.clauseId === 'liability_cap');
  const isUncapped = liabilityClause ? liabilityClause.exposureUsd === null : false;
  const effectiveCapMultiple = isUncapped
    ? null
    : (liabilityClause?.activeMetrics.superCapMultiple ??
      liabilityClause?.activeMetrics.liabilityCapMultiple ??
      1.0);
  const aggregateExposureUsd = isUncapped
    ? null
    : Math.round((effectiveCapMultiple ?? 1.0) * contract.acvUsd);

  const exposureSummary = isUncapped
    ? 'Uncapped Direct & Consequential Exposure (∞)'
    : `${(effectiveCapMultiple ?? 1.0).toFixed(1)}x ACV Super-Cap (${formatUsd(aggregateExposureUsd!)})`;

  const requiredSet = new Set<ApproverRole>();
  for (const c of clauseResults) {
    for (const role of c.requiredRoles) {
      requiredSet.add(role);
    }
  }
  if (contract.acvUsd >= 500000 && escalationCount > 0) {
    requiredSet.add('GENERAL_COUNSEL');
    requiredSet.add('VP_FINANCE');
  }
  const requiredRoles = sortRoles(requiredSet);

  // Only sign-offs after the latest reject_redline count toward active quorum
  let lastRejectIndex = -1;
  for (let i = ledger.length - 1; i >= 0; i -= 1) {
    if (ledger[i].decision === 'reject_redline') {
      lastRejectIndex = i;
      break;
    }
  }
  const rejectedBy = lastRejectIndex >= 0 ? ledger[lastRejectIndex] : null;
  const activeSignoffs = ledger
    .slice(lastRejectIndex + 1)
    .filter(
      (entry) =>
        (entry.decision === 'approve_exception' || entry.decision === 'approve_signature') &&
        entry.approverId !== contract.requester.accountId
    );

  const satisfiedRoles = sortRoles(
    activeSignoffs
      .map((entry) => entry.approverRole)
      .filter((role) => requiredRoles.includes(role))
  );
  const missingRoles = requiredRoles.filter((role) => !satisfiedRoles.includes(role));
  const quorumSatisfied = missingRoles.length === 0;

  let verdict: ContractEvaluation['verdict'];
  let verdictSummary: string;

  if (!verified.valid) {
    verdict = 'BLOCKED_REDLINE_POLICY';
    verdictSummary = `Execution halted: SHA-256 signature ledger integrity failure (${verified.reason}).`;
  } else if (blockerCount > 0) {
    verdict = 'BLOCKED_REDLINE_POLICY';
    verdictSummary = `Execution blocked by ${blockerCount} Tier-1 redline policy violation${blockerCount > 1 ? 's' : ''}. Move blocking clauses to Approved Fallback or Corporate Standard before signature.`;
  } else if (rejectedBy && activeSignoffs.length === 0) {
    verdict = 'BLOCKED_REDLINE_POLICY';
    verdictSummary = `Execution held following formal redline rejection by ${rejectedBy.approverName} (${rejectedBy.approverRole}).`;
  } else if (!quorumSatisfied) {
    verdict = 'QUORUM_REQUIRED';
    verdictSummary = `Zero Tier-1 blockers remain. Waiting on ${missingRoles.join(' + ')} quorum sign-off for ${escalationCount} Approved Fallback exception${escalationCount === 1 ? '' : 's'}.`;
  } else {
    verdict = 'READY_FOR_SIGNATURE';
    verdictSummary =
      requiredRoles.length === 0
        ? 'All 6 clauses match Corporate Standard. Cleared for immediate DocuSign / Ironclad execution.'
        : `All ${requiredRoles.length} required counsel quorum roles (${satisfiedRoles.join(', ')}) sealed in SHA-256 ledger. Cleared for signature.`;
  }

  return {
    contractId: contract.contractId,
    jiraIssueKey: contract.jiraIssueKey,
    counterpartyName: contract.counterpartyName,
    acvUsd: contract.acvUsd,
    tcvUsd: contract.tcvUsd,
    dealRiskScore,
    aggregateExposureUsd,
    effectiveCapMultiple,
    exposureSummary,
    blockerCount,
    escalationCount,
    clearedCount,
    clauseResults,
    quorum: {
      requiredRoles,
      satisfiedRoles,
      missingRoles,
      quorumSatisfied,
      activeSignoffs,
      rejectedBy: activeSignoffs.length === 0 ? rejectedBy : null
    },
    ledgerValid: verified.valid,
    verdict,
    verdictSummary
  };
}

export function applyClauseStance(
  contract: ContractDealRecord,
  clauseId: ClauseId,
  stance: ClauseStance
): ContractDealRecord {
  return {
    ...contract,
    clauses: contract.clauses.map((clause) =>
      clause.clauseId === clauseId ? { ...clause, stance } : clause
    )
  };
}

export function applyAllApprovedFallbacks(contract: ContractDealRecord): ContractDealRecord {
  return {
    ...contract,
    clauses: contract.clauses.map((clause) =>
      clause.stance === 'counterparty_redline'
        ? { ...clause, stance: 'approved_fallback' }
        : clause
    )
  };
}

export function appendSignatureReceipt(
  contract: ContractDealRecord,
  evaluation: ContractEvaluation,
  existingLedger: SignatureReceiptEntry[],
  input: {
    decision: ApprovalDecision;
    approverId: string;
    approverName: string;
    approverRole: ApproverRole;
    rationale: string;
    timestamp?: string;
  }
): {
  ok: boolean;
  error?: string;
  entry?: SignatureReceiptEntry;
  ledger: SignatureReceiptEntry[];
  verification: LedgerVerificationResult;
} {
  const existingVerification = verifyLedgerChain(existingLedger);
  if (!existingVerification.valid) {
    return {
      ok: false,
      error: `Cannot append sign-off to tampered ledger: ${existingVerification.reason}`,
      ledger: existingLedger,
      verification: existingVerification
    };
  }

  const approverId = input.approverId.trim();
  const approverName = input.approverName.trim();
  const rationale = input.rationale.trim();

  if (!approverId || !approverName) {
    return {
      ok: false,
      error: 'Approver accountId and displayName are required.',
      ledger: existingLedger,
      verification: existingVerification
    };
  }
  if (rationale.length < 8) {
    return {
      ok: false,
      error: 'Provide a concise legal or commercial rationale (minimum 8 characters).',
      ledger: existingLedger,
      verification: existingVerification
    };
  }
  if (approverId === contract.requester.accountId) {
    return {
      ok: false,
      error: `Separation of duties violation: deal requester ${contract.requester.displayName} (${approverId}) cannot self-approve contract redline exceptions.`,
      ledger: existingLedger,
      verification: existingVerification
    };
  }
  if (input.decision === 'approve_signature' && evaluation.blockerCount > 0) {
    return {
      ok: false,
      error: `Cannot approve signature while ${evaluation.blockerCount} Tier-1 blocking redline(s) remain active. Negotiate to Approved Fallback or Corporate Standard first.`,
      ledger: existingLedger,
      verification: existingVerification
    };
  }

  const seq = existingLedger.length + 1;
  const previousHash =
    existingLedger.length > 0 ? existingLedger[existingLedger.length - 1].receiptHash : GENESIS_HASH;
  const timestamp = input.timestamp ?? new Date().toISOString();

  const unsignedEntry: Omit<SignatureReceiptEntry, 'receiptHash'> = {
    seq,
    receiptId: `SIG-${contract.jiraIssueKey}-${String(seq).padStart(3, '0')}`,
    contractId: contract.contractId,
    jiraIssueKey: contract.jiraIssueKey,
    timestamp,
    decision: input.decision,
    approverId,
    approverName,
    approverRole: input.approverRole,
    rationale,
    stanceSnapshot: buildStanceSnapshot(contract),
    dealRiskScoreAtSignoff: evaluation.dealRiskScore,
    previousHash
  };

  const receiptHash = computeReceiptHash(unsignedEntry);
  const entry: SignatureReceiptEntry = { ...unsignedEntry, receiptHash };
  const nextLedger = [...existingLedger, entry];
  const verification = verifyLedgerChain(nextLedger);

  return {
    ok: true,
    entry,
    ledger: nextLedger,
    verification
  };
}

export function tamperLedgerForDrill(
  ledger: SignatureReceiptEntry[]
): SignatureReceiptEntry[] {
  if (ledger.length === 0) return ledger;
  return ledger.map((entry, idx) =>
    idx === ledger.length - 1
      ? { ...entry, rationale: `${entry.rationale} [UNAUTHORIZED POST-SIGN EDIT]` }
      : entry
  );
}

export function buildSeedLedgers(
  contracts: ContractDealRecord[]
): Record<string, SignatureReceiptEntry[]> {
  const ledgers: Record<string, SignatureReceiptEntry[]> = {};

  for (const contract of contracts) {
    if (contract.contractId === 'MSA-2026-NRV-02') {
      const ev0 = evaluateContractRedlines(contract, []);
      const res1 = appendSignatureReceipt(contract, ev0, [], {
        decision: 'approve_exception',
        approverId: COUNSEL_DIRECTORY.sec_priya.accountId,
        approverName: COUNSEL_DIRECTORY.sec_priya.displayName,
        approverRole: 'SECURITY_COUNSEL',
        rationale: 'Approved 36-hour post-confirmation breach notice fallback per InfoSec Playbook § 7.3.',
        timestamp: '2026-12-03T15:20:00.000Z'
      });
      ledgers[contract.contractId] = res1.ledger;
    } else if (contract.contractId === 'MSA-2026-VRD-04') {
      const ev0 = evaluateContractRedlines(contract, []);
      const res1 = appendSignatureReceipt(contract, ev0, [], {
        decision: 'approve_exception',
        approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
        approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
        approverRole: 'GENERAL_COUNSEL',
        rationale: 'Approved 2.0x/3.0x ACV HIPAA super-cap fallback aligned with LEGAL-603 Cascade Medical precedent.',
        timestamp: '2026-12-02T14:10:00.000Z'
      });
      const ev1 = evaluateContractRedlines(contract, res1.ledger);
      const res2 = appendSignatureReceipt(contract, ev1, res1.ledger, {
        decision: 'approve_signature',
        approverId: COUNSEL_DIRECTORY.fin_marcus.accountId,
        approverName: COUNSEL_DIRECTORY.fin_marcus.displayName,
        approverRole: 'VP_FINANCE',
        rationale: 'Confirmed 36-month committed TCV ($1.02M) and approved 3.0x super-cap financial exposure.',
        timestamp: '2026-12-02T16:45:00.000Z'
      });
      ledgers[contract.contractId] = res2.ledger;
    } else {
      ledgers[contract.contractId] = [];
    }
  }

  return ledgers;
}

export function buildPrecedentGraph(
  contract: ContractDealRecord,
  clauseFilter: ClauseId | null = null
): PrecedentGraphResult {
  const nodes: PrecedentGraphNode[] = [];
  const edges: PrecedentGraphEdge[] = [];
  const seenNodes = new Set<string>();

  const addNode = (node: PrecedentGraphNode) => {
    if (!seenNodes.has(node.id)) {
      seenNodes.add(node.id);
      nodes.push(node);
    }
  };

  const rootId = `contract:${contract.contractId}`;
  addNode({
    id: rootId,
    urn: contract.contractUrn,
    kind: 'CONTRACT',
    label: `${contract.jiraIssueKey} · ${contract.counterpartyName}`,
    sublabel: `${contract.documentType} · ${formatUsd(contract.acvUsd)} ACV`,
    tier: 'PRIMARY'
  });

  const matchedPrecedents = clauseFilter
    ? contract.precedents.filter((p) => p.clauseId === clauseFilter)
    : contract.precedents;

  for (const prec of matchedPrecedents) {
    const precId = `prec:${prec.precedentId}`;
    addNode({
      id: precId,
      urn: prec.issueUrn,
      kind: 'JIRA_PRECEDENT',
      label: `${prec.jiraIssueKey} · ${prec.customerName}`,
      sublabel: `${prec.signedQuarter} · ${formatUsd(prec.acvUsd)} ACV (${prec.clauseId})`,
      clauseId: prec.clauseId,
      tier: 'PRECEDENT'
    });
    edges.push({
      from: rootId,
      to: precId,
      relation: 'PRECEDENT_MATCH',
      label: prec.clauseId
    });

    const pbId = `pb:${prec.confluencePlaybookPageId}`;
    const matchingClause = contract.clauses.find((c) => c.clauseId === prec.clauseId);
    addNode({
      id: pbId,
      urn: prec.playbookUrn,
      kind: 'CONFLUENCE_PLAYBOOK',
      label: `${prec.confluencePlaybookPageId} · ${matchingClause?.sectionRef ?? 'Playbook'}`,
      sublabel: matchingClause?.playbookTitle ?? 'Corporate Legal Playbook',
      clauseId: prec.clauseId,
      tier: 'PLAYBOOK'
    });
    edges.push({
      from: precId,
      to: pbId,
      relation: 'GOVERNED_BY',
      label: 'Playbook guardrail'
    });

    const approverId = `counsel:${prec.approverRole}`;
    addNode({
      id: approverId,
      urn: prec.approverUrn,
      kind: 'COUNSEL_APPROVER',
      label: prec.approverName,
      sublabel: prec.approverRole.replace('_', ' '),
      tier: 'COUNSEL'
    });
    edges.push({
      from: precId,
      to: approverId,
      relation: 'APPROVED_BY',
      label: 'Prior signatory'
    });
  }

  for (const counsel of contract.designatedCounsel) {
    const cId = `counsel:${counsel.approverRole ?? counsel.accountId}`;
    addNode({
      id: cId,
      urn: counsel.userUrn,
      kind: 'COUNSEL_APPROVER',
      label: counsel.displayName,
      sublabel: counsel.role,
      tier: 'COUNSEL'
    });
    edges.push({
      from: rootId,
      to: cId,
      relation: 'ESCALATES_TO',
      label: 'Quorum desk'
    });
  }

  return {
    contractId: contract.contractId,
    jiraIssueKey: contract.jiraIssueKey,
    clauseFilter,
    nodes,
    edges,
    precedents: matchedPrecedents,
    summary: `Mapped ${matchedPrecedents.length} Teamwork Graph signed enterprise precedent${matchedPrecedents.length === 1 ? '' : 's'}, ${nodes.filter((n) => n.kind === 'CONFLUENCE_PLAYBOOK').length} Confluence playbook rule${nodes.filter((n) => n.kind === 'CONFLUENCE_PLAYBOOK').length === 1 ? '' : 's'}, and ${nodes.filter((n) => n.kind === 'COUNSEL_APPROVER').length} counsel approvers for ${contract.jiraIssueKey}.`
  };
}

export function generateSignatureCertificate(
  contract: ContractDealRecord,
  evaluation: ContractEvaluation,
  ledger: SignatureReceiptEntry[],
  verification?: LedgerVerificationResult,
  issuedAt?: string
): SignatureCertificate {
  const verified = verification ?? verifyLedgerChain(ledger);
  const body = {
    certificateId: `CERT-${contract.contractId}-${ledger.length}`,
    issuedAt: issuedAt ?? new Date().toISOString(),
    contractId: contract.contractId,
    jiraIssueKey: contract.jiraIssueKey,
    counterpartyName: contract.counterpartyName,
    acvUsd: contract.acvUsd,
    tcvUsd: contract.tcvUsd,
    verdict: evaluation.verdict,
    dealRiskScore: evaluation.dealRiskScore,
    exposureSummary: evaluation.exposureSummary,
    quorumRolesSatisfied: evaluation.quorum.satisfiedRoles,
    ledgerHeadHash: verified.headHash,
    ledgerEntries: ledger.length,
    ledgerVerified: verified.valid,
    clauseSummary: evaluation.clauseResults.map((c) => ({
      sectionRef: c.sectionRef,
      clauseId: c.clauseId,
      title: c.title,
      stance: c.stance,
      severity: c.severity
    }))
  };
  const certificateDigest = sha256Hex(canonicalJson(body));
  return { ...body, certificateDigest };
}

export function exportLegalBriefAdf(
  contract: ContractDealRecord,
  evaluation: ContractEvaluation,
  ledger: SignatureReceiptEntry[],
  verification?: LedgerVerificationResult
): Record<string, unknown> {
  const verified = verification ?? verifyLedgerChain(ledger);
  const clauseBullets = evaluation.clauseResults.map((c) => ({
    type: 'listItem',
    content: [
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `${c.sectionRef} ${c.title} [${c.severity}] — ${c.stance} (${c.exposureLabel}) · Playbook ${c.playbookPageId}`
          }
        ]
      }
    ]
  }));

  return {
    version: 1,
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 3 },
        content: [
          {
            type: 'text',
            text: `ClauseGuard Redline Gate — ${contract.jiraIssueKey} (${contract.counterpartyName})`
          }
        ]
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `Verdict: ${evaluation.verdict} | Risk Score: ${evaluation.dealRiskScore}/100 | Exposure: ${evaluation.exposureSummary} | Quorum: ${evaluation.quorum.satisfiedRoles.join(', ') || 'None'} / Required: ${evaluation.quorum.requiredRoles.join(', ') || 'None'}`
          }
        ]
      },
      {
        type: 'bulletList',
        content: clauseBullets
      },
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: `SHA-256 Signature Ledger: ${verified.valid ? 'VERIFIED' : 'TAMPERED'} (${ledger.length} entries, head ${verified.headHash.slice(0, 16)}...)`
          }
        ]
      }
    ]
  };
}
