import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  appendSignatureReceipt,
  applyAllApprovedFallbacks,
  buildSeedLedgers,
  evaluateContractRedlines,
  exportLegalBriefAdf,
  generateSignatureCertificate,
  GENESIS_HASH,
  tamperLedgerForDrill,
  verifyLedgerChain
} from '../src/engine/clauseGuardEngine';
import { cloneContracts, COUNSEL_DIRECTORY } from '../src/engine/fixtures';
import { canonicalJson, sha256Hex } from '../src/engine/sha256';

describe('FIPS 180-4 SHA-256 ledger, separation of duties, tamper detection, and certificates', () => {
  it('matches Node.js crypto SHA-256 bit-for-bit across ASCII, empty string, and Unicode section symbols', () => {
    const vectors = [
      '',
      'ClauseGuard Forge § 8.1 Uncapped Liability Cap Check',
      canonicalJson({ b: 2, a: [1, '§ 9.2', true], nested: { z: 'ok', m: null } })
    ];
    for (const v of vectors) {
      const expected = createHash('sha256').update(v, 'utf8').digest('hex');
      expect(sha256Hex(v)).toBe(expected);
    }
  });

  it('canonicalJson produces identical output regardless of key insertion order', () => {
    const a = { z: 1, a: { d: 4, c: 3 } };
    const b = { a: { c: 3, d: 4 }, z: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
  });

  it('blocks deal requester from self-approving a redline exception (separation of duties)', () => {
    const helios = applyAllApprovedFallbacks(cloneContracts()[0]);
    const ev = evaluateContractRedlines(helios, []);
    const res = appendSignatureReceipt(helios, ev, [], {
      decision: 'approve_exception',
      approverId: helios.requester.accountId,
      approverName: helios.requester.displayName,
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'Attempting self approval on own sales contract.'
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('Separation of duties');
    expect(res.ledger).toHaveLength(0);
  });

  it('blocks approve_signature while Tier-1 blocking redlines remain active', () => {
    const helios = cloneContracts()[0];
    const ev = evaluateContractRedlines(helios, []);
    const res = appendSignatureReceipt(helios, ev, [], {
      decision: 'approve_signature',
      approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
      approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'Trying to release contract before resolving blockers.'
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('Tier-1 blocking redline');
  });

  it('rejects missing approver identity or rationale shorter than 8 characters', () => {
    const helios = applyAllApprovedFallbacks(cloneContracts()[0]);
    const ev = evaluateContractRedlines(helios, []);

    const missingId = appendSignatureReceipt(helios, ev, [], {
      decision: 'approve_exception',
      approverId: '   ',
      approverName: 'Claire Whitmore',
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'Valid rationale string here.'
    });
    expect(missingId.ok).toBe(false);

    const shortRationale = appendSignatureReceipt(helios, ev, [], {
      decision: 'approve_exception',
      approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
      approverName: 'Claire Whitmore',
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'OK'
    });
    expect(shortRationale.ok).toBe(false);
    expect(shortRationale.error).toContain('minimum 8 characters');
  });

  it('chains previousHash from GENESIS_HASH across sequential receipts and verifies intact', () => {
    const helios = applyAllApprovedFallbacks(cloneContracts()[0]);
    const ev0 = evaluateContractRedlines(helios, []);
    const r1 = appendSignatureReceipt(helios, ev0, [], {
      decision: 'approve_exception',
      approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
      approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'GC sign-off on fallback liability super-cap.',
      timestamp: '2026-12-04T04:00:00.000Z'
    });
    expect(r1.entry?.previousHash).toBe(GENESIS_HASH);
    expect(r1.entry?.receiptHash).toHaveLength(64);

    const ev1 = evaluateContractRedlines(helios, r1.ledger);
    const r2 = appendSignatureReceipt(helios, ev1, r1.ledger, {
      decision: 'approve_exception',
      approverId: COUNSEL_DIRECTORY.fin_marcus.accountId,
      approverName: COUNSEL_DIRECTORY.fin_marcus.displayName,
      approverRole: 'VP_FINANCE',
      rationale: 'VP Finance sign-off on $1.44M financial exposure.',
      timestamp: '2026-12-04T04:05:00.000Z'
    });
    expect(r2.entry?.previousHash).toBe(r1.entry?.receiptHash);
    const verified = verifyLedgerChain(r2.ledger);
    expect(verified.valid).toBe(true);
    expect(verified.entriesChecked).toBe(2);
    expect(verified.headHash).toBe(r2.entry?.receiptHash);
  });

  it('detects post-sign tampering via tamperLedgerForDrill and halts contract signature verdict', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const veridian = contracts[3];
    const cleanLedger = ledgers[veridian.contractId];
    expect(verifyLedgerChain(cleanLedger).valid).toBe(true);

    const tampered = tamperLedgerForDrill(cleanLedger);
    const verification = verifyLedgerChain(tampered);
    expect(verification.valid).toBe(false);
    expect(verification.brokenAtSeq).toBe(2);
    expect(verification.reason).toContain('SHA-256 digest mismatch');

    const ev = evaluateContractRedlines(veridian, tampered, verification);
    expect(ev.ledgerValid).toBe(false);
    expect(ev.verdict).toBe('BLOCKED_REDLINE_POLICY');
  });

  it('prevents appending new receipts onto an already tampered ledger', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const veridian = contracts[3];
    const tampered = tamperLedgerForDrill(ledgers[veridian.contractId]);
    const ev = evaluateContractRedlines(veridian, tampered);

    const res = appendSignatureReceipt(veridian, ev, tampered, {
      decision: 'approve_exception',
      approverId: COUNSEL_DIRECTORY.sec_priya.accountId,
      approverName: COUNSEL_DIRECTORY.sec_priya.displayName,
      approverRole: 'SECURITY_COUNSEL',
      rationale: 'Attempting append on broken chain.'
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('tampered ledger');
  });

  it('detects sequence number tampering and broken previousHash linkage', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const clean = ledgers[contracts[3].contractId];

    const badSeq = [{ ...clean[0], seq: 9 }, clean[1]];
    expect(verifyLedgerChain(badSeq).valid).toBe(false);
    expect(verifyLedgerChain(badSeq).reason).toContain('Sequence mismatch');

    const badPrev = [clean[0], { ...clean[1], previousHash: 'f'.repeat(64) }];
    expect(verifyLedgerChain(badPrev).valid).toBe(false);
    expect(verifyLedgerChain(badPrev).reason).toContain('Broken chain link');
  });

  it('invalidates earlier quorum sign-offs when a formal reject_redline receipt is recorded', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const veridian = contracts[3];
    const clean = ledgers[veridian.contractId];
    const evBefore = evaluateContractRedlines(veridian, clean);
    expect(evBefore.verdict).toBe('READY_FOR_SIGNATURE');

    const rejected = appendSignatureReceipt(veridian, evBefore, clean, {
      decision: 'reject_redline',
      approverId: COUNSEL_DIRECTORY.gc_claire.accountId,
      approverName: COUNSEL_DIRECTORY.gc_claire.displayName,
      approverRole: 'GENERAL_COUNSEL',
      rationale: 'Counterparty inserted undisclosed schedule attachment; holding signature.'
    });
    expect(rejected.ok).toBe(true);
    const evAfter = evaluateContractRedlines(veridian, rejected.ledger);
    expect(evAfter.verdict).toBe('BLOCKED_REDLINE_POLICY');
    expect(evAfter.quorum.satisfiedRoles).toEqual([]);
    expect(evAfter.quorum.rejectedBy?.decision).toBe('reject_redline');
  });

  it('generates deterministic Signature Approval Certificate with 64-hex SHA-256 digest', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const veridian = contracts[3];
    const ledger = ledgers[veridian.contractId];
    const ev = evaluateContractRedlines(veridian, ledger);

    const cert1 = generateSignatureCertificate(veridian, ev, ledger, undefined, '2026-12-04T04:30:00.000Z');
    const cert2 = generateSignatureCertificate(veridian, ev, ledger, undefined, '2026-12-04T04:30:00.000Z');
    expect(cert1.certificateDigest).toBe(cert2.certificateDigest);
    expect(cert1.certificateDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(cert1.verdict).toBe('READY_FOR_SIGNATURE');
    expect(cert1.clauseSummary).toHaveLength(6);
  });

  it('exports valid Jira Atlassian Document Format (ADF v1) summary brief', () => {
    const contracts = cloneContracts();
    const ledgers = buildSeedLedgers(contracts);
    const veridian = contracts[3];
    const ledger = ledgers[veridian.contractId];
    const ev = evaluateContractRedlines(veridian, ledger);

    const adf = exportLegalBriefAdf(veridian, ev, ledger) as {
      version: number;
      type: string;
      content: Array<{ type: string }>;
    };
    expect(adf.version).toBe(1);
    expect(adf.type).toBe('doc');
    expect(adf.content[0].type).toBe('heading');
    expect(adf.content.some((node) => node.type === 'bulletList')).toBe(true);
  });
});
