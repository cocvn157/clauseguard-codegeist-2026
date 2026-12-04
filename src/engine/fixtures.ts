import type { ContractDealRecord, DealStakeholder } from './types';

export const COUNSEL_DIRECTORY: Record<string, DealStakeholder> = {
  gc_claire: {
    accountId: '557058:gc-claire-whitmore',
    displayName: 'Claire Whitmore',
    role: 'General Counsel',
    approverRole: 'GENERAL_COUNSEL',
    teamUrn: 'tg:team:commercial-legal',
    userUrn: 'tg:user:claire-whitmore-gc'
  },
  fin_marcus: {
    accountId: '557058:fin-marcus-chen',
    displayName: 'Marcus Chen',
    role: 'VP Finance & Deal Desk',
    approverRole: 'VP_FINANCE',
    teamUrn: 'tg:team:strategic-finance',
    userUrn: 'tg:user:marcus-chen-vpfin'
  },
  sec_priya: {
    accountId: '557058:sec-priya-nair',
    displayName: 'Priya Nair',
    role: 'Security & Privacy Counsel',
    approverRole: 'SECURITY_COUNSEL',
    teamUrn: 'tg:team:infosec-privacy',
    userUrn: 'tg:user:priya-nair-seccounsel'
  }
};

const SEED_CONTRACTS: ContractDealRecord[] = [
  {
    contractId: 'MSA-2026-HEL-01',
    jiraIssueKey: 'LEGAL-614',
    projectKey: 'LEGAL',
    counterpartyName: 'Helios BioDiagnostics Corp.',
    documentType: 'Enterprise MSA + DPA',
    segment: 'Strategic Life Sciences',
    acvUsd: 480000,
    termMonths: 36,
    tcvUsd: 1440000,
    targetCloseDate: '2026-12-18',
    contractUrn: 'tg:deal:msa-2026-hel-01',
    requester: {
      accountId: '557058:ae-david-hollis',
      displayName: 'David Hollis',
      role: 'Enterprise Account Executive',
      teamUrn: 'tg:team:enterprise-sales',
      userUrn: 'tg:user:david-hollis-ae'
    },
    designatedCounsel: [
      COUNSEL_DIRECTORY.gc_claire,
      COUNSEL_DIRECTORY.fin_marcus,
      COUNSEL_DIRECTORY.sec_priya
    ],
    clauses: [
      {
        clauseId: 'liability_cap',
        sectionRef: '§ 8.1',
        title: 'Aggregate Liability Cap & Super-Cap',
        playbookPageId: 'CONF-PB-801',
        playbookTitle: 'Commercial Liability & Super-Cap Playbook v4.2',
        playbookSection: 'Section 8.1 — Financial Exposure Ceiling',
        stance: 'counterparty_redline',
        corporateStandardText:
          'Each party’s aggregate cumulative liability arising out of or related to this Agreement shall not exceed the Fees paid or payable by Customer in the twelve (12) months preceding the claim (1.0x ACV), with a 2.0x ACV super-cap solely for Data Protection and IP Indemnity.',
        counterpartyRedlineText:
          'Provider’s aggregate liability for direct, indirect, and consequential damages arising from confidentiality breaches, security incidents, or SLA failures shall be UNCAPPED, with no exclusion for lost profits or business interruption.',
        approvedFallbackText:
          'General aggregate liability is capped at two times (2.0x) the prior twelve (12) months’ Fees ($960,000), with a strictly bounded 3.0x ACV super-cap ($1,440,000) solely for confirmed Data Breach and third-party IP Indemnification; consequential damages remain excluded.',
        diffDeletions: [
          'shall not exceed the Fees paid or payable by Customer in the twelve (12) months preceding the claim (1.0x ACV)',
          'excluding consequential damages and lost profits'
        ],
        diffInsertions: [
          'shall be UNCAPPED for direct, indirect, and consequential damages',
          'with no exclusion for lost profits or business interruption'
        ],
        fallbackGuidance:
          'Playbook Tier-1 fallback authorizes 2.0x ACV general cap + 3.0x ACV super-cap for strategic deals >= $400k ACV, conditioned on GC + VP Finance quorum sign-off.',
        metricsByStance: {
          counterparty_redline: { liabilityCapMultiple: null, superCapMultiple: null },
          approved_fallback: { liabilityCapMultiple: 2.0, superCapMultiple: 3.0 },
          corporate_standard: { liabilityCapMultiple: 1.0, superCapMultiple: 2.0 }
        }
      },
      {
        clauseId: 'ip_indemnity',
        sectionRef: '§ 9.2',
        title: 'IP Indemnification Symmetry',
        playbookPageId: 'CONF-PB-902',
        playbookTitle: 'Intellectual Property & Indemnity Playbook v3.8',
        playbookSection: 'Section 9.2 — Mutual Defense Obligations',
        stance: 'counterparty_redline',
        corporateStandardText:
          'Provider and Customer provide mutual third-party intellectual property indemnification covering Provider’s core SaaS platform and Customer’s supplied training data or custom integrations, subject to standard combination and open-source carve-outs.',
        counterpartyRedlineText:
          'Provider shall unilaterally defend and indemnify Customer against all IP claims including Customer modifications and third-party API combinations; Customer assumes zero reciprocal indemnity obligations for Customer Data.',
        approvedFallbackText:
          'Mutual IP indemnification applies to Provider’s unmodified Services and Customer’s non-compliant Data uploads, with Provider defense capped under the § 8.1 3.0x ACV super-cap and standard combination carve-outs retained.',
        diffDeletions: [
          'Provider and Customer provide mutual third-party intellectual property indemnification',
          'subject to standard combination and open-source carve-outs'
        ],
        diffInsertions: [
          'Provider shall unilaterally defend and indemnify Customer including Customer modifications',
          'Customer assumes zero reciprocal indemnity obligations'
        ],
        fallbackGuidance:
          'Never accept uncapped unilateral indemnity over customer modifications. Fallback retains mutual scope plus explicit combination carve-outs.',
        metricsByStance: {
          counterparty_redline: { ipIndemnityMutual: false },
          approved_fallback: { ipIndemnityMutual: true },
          corporate_standard: { ipIndemnityMutual: true }
        }
      },
      {
        clauseId: 'ai_data_rights',
        sectionRef: '§ 5.4',
        title: 'AI Model Training & Publicity Rights',
        playbookPageId: 'CONF-PB-504',
        playbookTitle: 'AI Governance & Customer Data Rights Standard v2.5',
        playbookSection: 'Section 5.4 — Zero Foundation-Model Training',
        stance: 'counterparty_redline',
        corporateStandardText:
          'Provider shall not use Customer Data or Prompts to train generalized or cross-tenant AI models. Neither party may issue press releases or display counterparty marks without prior written consent.',
        counterpartyRedlineText:
          'Customer grants Provider a perpetual license to train shared industry AI benchmarks on Customer workspace outputs, while Customer retains unilateral rights to publish Provider security audit excerpts externally.',
        approvedFallbackText:
          'Zero LLM or cross-tenant foundation-model training on Customer Data; aggregated, irreversibly de-identified performance telemetry permitted solely for latency tuning, and all publicity or security-report disclosures require mutual written sign-off.',
        diffDeletions: [
          'shall not use Customer Data or Prompts to train generalized or cross-tenant AI models',
          'without prior written consent'
        ],
        diffInsertions: [
          'perpetual license to train shared industry AI benchmarks on Customer workspace outputs',
          'unilateral rights to publish Provider security audit excerpts externally'
        ],
        fallbackGuidance:
          'Counterparty insertion creates mutual confidentiality and AI compliance exposure. Move to Corporate Standard or Approved Telemetry-Only Fallback with Security Counsel review.',
        metricsByStance: {
          counterparty_redline: { aiTrainingAllowed: true, unilateralPublicity: true },
          approved_fallback: { aiTrainingAllowed: false, unilateralPublicity: false },
          corporate_standard: { aiTrainingAllowed: false, unilateralPublicity: false }
        }
      },
      {
        clauseId: 'breach_sla',
        sectionRef: '§ 7.3',
        title: 'Security Breach Notification SLA',
        playbookPageId: 'CONF-PB-703',
        playbookTitle: 'InfoSec Incident Response & DPA Playbook v5.1',
        playbookSection: 'Section 7.3 — Notification Window',
        stance: 'counterparty_redline',
        corporateStandardText:
          'Provider shall notify Customer’s designated Security Officer without undue delay and no later than seventy-two (72) hours after confirming a Personal Data Breach affecting Customer Data.',
        counterpartyRedlineText:
          'Provider must notify Customer within twelve (12) hours of any suspected security anomaly, automated IDS alert, or unverified third-party vulnerability scan.',
        approvedFallbackText:
          'Provider shall notify Customer within thirty-six (36) hours after confirming unauthorized access to Customer Production Data, with rolling root-cause updates every 24 hours until containment.',
        diffDeletions: [
          'seventy-two (72) hours after confirming a Personal Data Breach'
        ],
        diffInsertions: [
          'twelve (12) hours of any suspected security anomaly or automated IDS alert'
        ],
        fallbackGuidance:
          'Sub-24h unconfirmed alert notice is operationally unenforceable. Fallback allows 36 hours post-confirmation with Security Counsel sign-off.',
        metricsByStance: {
          counterparty_redline: { breachNoticeHours: 12 },
          approved_fallback: { breachNoticeHours: 36 },
          corporate_standard: { breachNoticeHours: 72 }
        }
      },
      {
        clauseId: 'venue_termination',
        sectionRef: '§ 12.1',
        title: 'Governing Venue & Termination for Convenience',
        playbookPageId: 'CONF-PB-121',
        playbookTitle: 'Revenue Recognition & Commercial Venue Policy v3.4',
        playbookSection: 'Section 12.1 — Committed Term & Forum',
        stance: 'counterparty_redline',
        corporateStandardText:
          'This Agreement is governed by Delaware law with exclusive venue in Wilmington, Delaware. Neither party may terminate for convenience during the committed Order Form term.',
        counterpartyRedlineText:
          'Governed by Swiss law under Geneva ICC arbitration. Customer may terminate this Agreement for convenience at any time upon thirty (30) days’ written notice with pro-rata refund of prepaid annual fees.',
        approvedFallbackText:
          'Governed by New York law with AAA commercial arbitration in New York, NY. No termination for convenience during the initial 24 months; non-renewal notice permitted 60 days prior to Year-3 anniversary.',
        diffDeletions: [
          'Delaware law with exclusive venue in Wilmington, Delaware',
          'Neither party may terminate for convenience during the committed Order Form term'
        ],
        diffInsertions: [
          'Swiss law under Geneva ICC arbitration',
          'terminate for convenience at any time upon thirty (30) days’ written notice with pro-rata refund'
        ],
        fallbackGuidance:
          '30-day termination for convenience breaks ASC 606 multi-year RPO booking recognition. Approved Fallback locks 24-month committed revenue under NY law.',
        metricsByStance: {
          counterparty_redline: { governingVenue: 'Geneva ICC (Swiss Law)', terminationForConvenienceDays: 30 },
          approved_fallback: { governingVenue: 'New York AAA', terminationForConvenienceDays: null },
          corporate_standard: { governingVenue: 'Delaware State/Federal', terminationForConvenienceDays: null }
        }
      },
      {
        clauseId: 'data_residency',
        sectionRef: '§ 6.2',
        title: 'Data Residency & EU SCC 2021 Controls',
        playbookPageId: 'CONF-PB-602',
        playbookTitle: 'Global Privacy, SCCs & Sub-Processor Residency v4.0',
        playbookSection: 'Section 6.2 — Cross-Border Transfer Safeguards',
        stance: 'corporate_standard',
        corporateStandardText:
          'Customer Production Data is pinned to Customer-selected US-East or EU-Frankfurt clusters, governed by EU 2021 Standard Contractual Clauses (Module 2) with 30-day advance sub-processor notification.',
        counterpartyRedlineText:
          'Customer requires dedicated single-tenant bare-metal isolation in Zurich without EU SCCs and grants local regulators unannounced direct physical inspection rights.',
        approvedFallbackText:
          'Logical EU-Frankfurt region pinning with EU 2021 SCCs (Module 2), ISO 27001/SOC2 Type II audit summaries in lieu of physical datacenter access, and 30-day sub-processor objection rights.',
        diffDeletions: [
          'governed by EU 2021 Standard Contractual Clauses (Module 2)'
        ],
        diffInsertions: [
          'dedicated single-tenant bare-metal isolation in Zurich without EU SCCs'
        ],
        fallbackGuidance:
          'Already aligned with Corporate Standard (EU-Frankfurt pinning + 2021 EU SCC Module 2).',
        metricsByStance: {
          counterparty_redline: { euScc2021Included: false, approvedDataResidency: false },
          approved_fallback: { euScc2021Included: true, approvedDataResidency: true },
          corporate_standard: { euScc2021Included: true, approvedDataResidency: true }
        }
      }
    ],
    precedents: [
      {
        precedentId: 'PREC-2026-041',
        jiraIssueKey: 'LEGAL-488',
        customerName: 'Aurelia Genomics Inc.',
        signedQuarter: 'Q3 2026',
        acvUsd: 520000,
        clauseId: 'liability_cap',
        approvedStance: 'approved_fallback',
        outcomeSummary: 'Accepted 2.0x ACV general cap + 3.0x ACV Data/IP super-cap after rejecting uncapped consequential damages.',
        approverName: 'Claire Whitmore',
        approverRole: 'GENERAL_COUNSEL',
        confluencePlaybookPageId: 'CONF-PB-801',
        dealUrn: 'tg:deal:msa-2026-aur-09',
        issueUrn: 'tg:issue:LEGAL-488',
        playbookUrn: 'tg:page:CONF-PB-801',
        approverUrn: 'tg:user:claire-whitmore-gc'
      },
      {
        precedentId: 'PREC-2026-052',
        jiraIssueKey: 'LEGAL-519',
        customerName: 'Meridian Pharma Group',
        signedQuarter: 'Q3 2026',
        acvUsd: 440000,
        clauseId: 'breach_sla',
        approvedStance: 'approved_fallback',
        outcomeSummary: 'Negotiated counterparty down from 12h suspected-event notice to 36h post-confirmation SLA.',
        approverName: 'Priya Nair',
        approverRole: 'SECURITY_COUNSEL',
        confluencePlaybookPageId: 'CONF-PB-703',
        dealUrn: 'tg:deal:msa-2026-mer-14',
        issueUrn: 'tg:issue:LEGAL-519',
        playbookUrn: 'tg:page:CONF-PB-703',
        approverUrn: 'tg:user:priya-nair-seccounsel'
      },
      {
        precedentId: 'PREC-2026-067',
        jiraIssueKey: 'LEGAL-562',
        customerName: 'Solstice Clinical Labs',
        signedQuarter: 'Q4 2026',
        acvUsd: 390000,
        clauseId: 'venue_termination',
        approvedStance: 'approved_fallback',
        outcomeSummary: 'Removed 30-day termination for convenience to preserve ASC 606 RPO; granted NY AAA arbitration.',
        approverName: 'Marcus Chen',
        approverRole: 'VP_FINANCE',
        confluencePlaybookPageId: 'CONF-PB-121',
        dealUrn: 'tg:deal:msa-2026-sol-21',
        issueUrn: 'tg:issue:LEGAL-562',
        playbookUrn: 'tg:page:CONF-PB-121',
        approverUrn: 'tg:user:marcus-chen-vpfin'
      }
    ]
  },
  {
    contractId: 'MSA-2026-NRV-02',
    jiraIssueKey: 'LEGAL-628',
    projectKey: 'LEGAL',
    counterpartyName: 'Northridge Financial Clearing',
    documentType: 'Master Subscription Agreement',
    segment: 'Enterprise FinServ',
    acvUsd: 720000,
    termMonths: 24,
    tcvUsd: 1440000,
    targetCloseDate: '2026-12-21',
    contractUrn: 'tg:deal:msa-2026-nrv-02',
    requester: {
      accountId: '557058:ae-hannah-brooks',
      displayName: 'Hannah Brooks',
      role: 'Strategic Account Director',
      teamUrn: 'tg:team:finserv-sales',
      userUrn: 'tg:user:hannah-brooks-ae'
    },
    designatedCounsel: [
      COUNSEL_DIRECTORY.gc_claire,
      COUNSEL_DIRECTORY.fin_marcus,
      COUNSEL_DIRECTORY.sec_priya
    ],
    clauses: [
      {
        clauseId: 'liability_cap',
        sectionRef: '§ 8.1',
        title: 'Aggregate Liability Cap & Super-Cap',
        playbookPageId: 'CONF-PB-801',
        playbookTitle: 'Commercial Liability & Super-Cap Playbook v4.2',
        playbookSection: 'Section 8.1 — Financial Exposure Ceiling',
        stance: 'approved_fallback',
        corporateStandardText:
          'Aggregate cumulative liability is capped at 1.0x prior 12-month Fees ($720,000), with a 2.0x super-cap ($1,440,000) for Data Protection and IP Indemnity.',
        counterpartyRedlineText:
          'Provider liability capped at 5.0x TCV ($7,200,000) with uncapped regulatory fines.',
        approvedFallbackText:
          'General cap set at 2.0x ACV ($1,440,000) with 3.0x ACV super-cap ($2,160,000) for confirmed Data Breach and IP Indemnity; consequential damages excluded.',
        diffDeletions: ['1.0x prior 12-month Fees ($720,000)'],
        diffInsertions: ['2.0x ACV general cap / 3.0x ACV super-cap ($2,160,000)'],
        fallbackGuidance:
          'Fallback language already negotiated with counterparty; awaiting GC + VP Finance dual quorum sign-off.',
        metricsByStance: {
          counterparty_redline: { liabilityCapMultiple: 5.0, superCapMultiple: 5.0 },
          approved_fallback: { liabilityCapMultiple: 2.0, superCapMultiple: 3.0 },
          corporate_standard: { liabilityCapMultiple: 1.0, superCapMultiple: 2.0 }
        }
      },
      {
        clauseId: 'ip_indemnity',
        sectionRef: '§ 9.2',
        title: 'IP Indemnification Symmetry',
        playbookPageId: 'CONF-PB-902',
        playbookTitle: 'Intellectual Property & Indemnity Playbook v3.8',
        playbookSection: 'Section 9.2 — Mutual Defense Obligations',
        stance: 'corporate_standard',
        corporateStandardText:
          'Mutual IP indemnification with standard combination, modification, and open-source exclusions.',
        counterpartyRedlineText: 'One-way provider IP indemnification without carve-outs.',
        approvedFallbackText:
          'Mutual IP indemnification tied to the § 8.1 3.0x ACV super-cap with standard carve-outs.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Counterparty accepted Corporate Standard mutual IP indemnity.',
        metricsByStance: {
          counterparty_redline: { ipIndemnityMutual: false },
          approved_fallback: { ipIndemnityMutual: true },
          corporate_standard: { ipIndemnityMutual: true }
        }
      },
      {
        clauseId: 'ai_data_rights',
        sectionRef: '§ 5.4',
        title: 'AI Model Training & Publicity Rights',
        playbookPageId: 'CONF-PB-504',
        playbookTitle: 'AI Governance & Customer Data Rights Standard v2.5',
        playbookSection: 'Section 5.4 — Zero Foundation-Model Training',
        stance: 'corporate_standard',
        corporateStandardText:
          'Zero cross-tenant AI model training on Customer Data; mutual written consent required for any publicity.',
        counterpartyRedlineText: 'Unilateral rights to publish penetration test details.',
        approvedFallbackText:
          'Zero LLM training; de-identified operational metrics only; written publicity approval.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Aligned with Corporate Standard zero-training clause.',
        metricsByStance: {
          counterparty_redline: { aiTrainingAllowed: true, unilateralPublicity: true },
          approved_fallback: { aiTrainingAllowed: false, unilateralPublicity: false },
          corporate_standard: { aiTrainingAllowed: false, unilateralPublicity: false }
        }
      },
      {
        clauseId: 'breach_sla',
        sectionRef: '§ 7.3',
        title: 'Security Breach Notification SLA',
        playbookPageId: 'CONF-PB-703',
        playbookTitle: 'InfoSec Incident Response & DPA Playbook v5.1',
        playbookSection: 'Section 7.3 — Notification Window',
        stance: 'approved_fallback',
        corporateStandardText: '72-hour notification after confirming a Personal Data Breach.',
        counterpartyRedlineText: '8-hour notification upon any suspected SOC alert.',
        approvedFallbackText:
          '36-hour notification following confirmed unauthorized access to Customer Production Data.',
        diffDeletions: ['72-hour notification'],
        diffInsertions: ['36-hour notification following confirmed unauthorized access'],
        fallbackGuidance: 'Security Counsel already signed off on 36h post-confirmation fallback.',
        metricsByStance: {
          counterparty_redline: { breachNoticeHours: 8 },
          approved_fallback: { breachNoticeHours: 36 },
          corporate_standard: { breachNoticeHours: 72 }
        }
      },
      {
        clauseId: 'venue_termination',
        sectionRef: '§ 12.1',
        title: 'Governing Venue & Termination for Convenience',
        playbookPageId: 'CONF-PB-121',
        playbookTitle: 'Revenue Recognition & Commercial Venue Policy v3.4',
        playbookSection: 'Section 12.1 — Committed Term & Forum',
        stance: 'approved_fallback',
        corporateStandardText: 'Delaware governing law; no termination for convenience.',
        counterpartyRedlineText: '45-day unilateral termination for convenience.',
        approvedFallbackText: 'New York law & AAA arbitration; full 24-month committed term.',
        diffDeletions: ['Delaware governing law'],
        diffInsertions: ['New York law & AAA arbitration'],
        fallbackGuidance: 'Approved NY AAA fallback preserves full 24-month RPO booking.',
        metricsByStance: {
          counterparty_redline: { governingVenue: 'London LCIA', terminationForConvenienceDays: 45 },
          approved_fallback: { governingVenue: 'New York AAA', terminationForConvenienceDays: null },
          corporate_standard: { governingVenue: 'Delaware State/Federal', terminationForConvenienceDays: null }
        }
      },
      {
        clauseId: 'data_residency',
        sectionRef: '§ 6.2',
        title: 'Data Residency & EU SCC 2021 Controls',
        playbookPageId: 'CONF-PB-602',
        playbookTitle: 'Global Privacy, SCCs & Sub-Processor Residency v4.0',
        playbookSection: 'Section 6.2 — Cross-Border Transfer Safeguards',
        stance: 'corporate_standard',
        corporateStandardText: 'US-East primary residency + EU 2021 SCCs Module 2 where applicable.',
        counterpartyRedlineText: 'On-premise air-gapped escrow requirement without SCCs.',
        approvedFallbackText: 'US-East pinned tenant + SOC2 Type II + EU 2021 SCCs.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Standard US-East residency accepted.',
        metricsByStance: {
          counterparty_redline: { euScc2021Included: false, approvedDataResidency: false },
          approved_fallback: { euScc2021Included: true, approvedDataResidency: true },
          corporate_standard: { euScc2021Included: true, approvedDataResidency: true }
        }
      }
    ],
    precedents: [
      {
        precedentId: 'PREC-2026-073',
        jiraIssueKey: 'LEGAL-577',
        customerName: 'Beacon Clearing Corp.',
        signedQuarter: 'Q4 2026',
        acvUsd: 690000,
        clauseId: 'liability_cap',
        approvedStance: 'approved_fallback',
        outcomeSummary: 'Dual GC + VP Finance sign-off granted for 2.0x/3.0x super-cap on $690k FinServ MSA.',
        approverName: 'Marcus Chen',
        approverRole: 'VP_FINANCE',
        confluencePlaybookPageId: 'CONF-PB-801',
        dealUrn: 'tg:deal:msa-2026-bcn-04',
        issueUrn: 'tg:issue:LEGAL-577',
        playbookUrn: 'tg:page:CONF-PB-801',
        approverUrn: 'tg:user:marcus-chen-vpfin'
      }
    ]
  },
  {
    contractId: 'DPA-2026-KST-03',
    jiraIssueKey: 'LEGAL-639',
    projectKey: 'LEGAL',
    counterpartyName: 'Kestrel Cloud Logistics GmbH',
    documentType: 'EU Data Processing Addendum',
    segment: 'EMEA Regulated',
    acvUsd: 210000,
    termMonths: 24,
    tcvUsd: 420000,
    targetCloseDate: '2026-12-20',
    contractUrn: 'tg:deal:dpa-2026-kst-03',
    requester: {
      accountId: '557058:ae-lukas-weber',
      displayName: 'Lukas Weber',
      role: 'EMEA Enterprise AE',
      teamUrn: 'tg:team:emea-sales',
      userUrn: 'tg:user:lukas-weber-ae'
    },
    designatedCounsel: [
      COUNSEL_DIRECTORY.gc_claire,
      COUNSEL_DIRECTORY.sec_priya
    ],
    clauses: [
      {
        clauseId: 'liability_cap',
        sectionRef: '§ 8.1',
        title: 'Aggregate Liability Cap & Super-Cap',
        playbookPageId: 'CONF-PB-801',
        playbookTitle: 'Commercial Liability & Super-Cap Playbook v4.2',
        playbookSection: 'Section 8.1 — Financial Exposure Ceiling',
        stance: 'corporate_standard',
        corporateStandardText: '1.0x ACV general cap ($210,000) and 2.0x ACV Data Protection super-cap ($420,000).',
        counterpartyRedlineText: 'Uncapped GDPR administrative fine pass-through.',
        approvedFallbackText: '2.0x ACV general cap + 3.0x ACV Data Protection super-cap.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Corporate Standard liability cap accepted.',
        metricsByStance: {
          counterparty_redline: { liabilityCapMultiple: null, superCapMultiple: null },
          approved_fallback: { liabilityCapMultiple: 2.0, superCapMultiple: 3.0 },
          corporate_standard: { liabilityCapMultiple: 1.0, superCapMultiple: 2.0 }
        }
      },
      {
        clauseId: 'ip_indemnity',
        sectionRef: '§ 9.2',
        title: 'IP Indemnification Symmetry',
        playbookPageId: 'CONF-PB-902',
        playbookTitle: 'Intellectual Property & Indemnity Playbook v3.8',
        playbookSection: 'Section 9.2 — Mutual Defense Obligations',
        stance: 'corporate_standard',
        corporateStandardText: 'Standard mutual IP indemnification.',
        counterpartyRedlineText: 'One-way vendor IP indemnity.',
        approvedFallbackText: 'Mutual IP indemnity with carve-outs.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Corporate Standard accepted.',
        metricsByStance: {
          counterparty_redline: { ipIndemnityMutual: false },
          approved_fallback: { ipIndemnityMutual: true },
          corporate_standard: { ipIndemnityMutual: true }
        }
      },
      {
        clauseId: 'ai_data_rights',
        sectionRef: '§ 5.4',
        title: 'AI Model Training & Publicity Rights',
        playbookPageId: 'CONF-PB-504',
        playbookTitle: 'AI Governance & Customer Data Rights Standard v2.5',
        playbookSection: 'Section 5.4 — Zero Foundation-Model Training',
        stance: 'corporate_standard',
        corporateStandardText: 'Zero AI model training on Customer Personal Data; mutual publicity consent.',
        counterpartyRedlineText: 'Broad telemetry resale without restriction.',
        approvedFallbackText: 'Zero AI training; anonymized service diagnostics only.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Corporate Standard accepted.',
        metricsByStance: {
          counterparty_redline: { aiTrainingAllowed: true, unilateralPublicity: true },
          approved_fallback: { aiTrainingAllowed: false, unilateralPublicity: false },
          corporate_standard: { aiTrainingAllowed: false, unilateralPublicity: false }
        }
      },
      {
        clauseId: 'breach_sla',
        sectionRef: '§ 7.3',
        title: 'Security Breach Notification SLA',
        playbookPageId: 'CONF-PB-703',
        playbookTitle: 'InfoSec Incident Response & DPA Playbook v5.1',
        playbookSection: 'Section 7.3 — Notification Window',
        stance: 'counterparty_redline',
        corporateStandardText: '72-hour notification after confirming a Personal Data Breach.',
        counterpartyRedlineText: '18-hour notification upon any unconfirmed security alert.',
        approvedFallbackText: '36-hour notification after confirming unauthorized access to EU Personal Data.',
        diffDeletions: ['72-hour notification after confirming'],
        diffInsertions: ['18-hour notification upon any unconfirmed security alert'],
        fallbackGuidance: 'Shift to 36h post-confirmation fallback to satisfy GDPR Article 33 without false-positive breaches.',
        metricsByStance: {
          counterparty_redline: { breachNoticeHours: 18 },
          approved_fallback: { breachNoticeHours: 36 },
          corporate_standard: { breachNoticeHours: 72 }
        }
      },
      {
        clauseId: 'venue_termination',
        sectionRef: '§ 12.1',
        title: 'Governing Venue & Termination for Convenience',
        playbookPageId: 'CONF-PB-121',
        playbookTitle: 'Revenue Recognition & Commercial Venue Policy v3.4',
        playbookSection: 'Section 12.1 — Committed Term & Forum',
        stance: 'corporate_standard',
        corporateStandardText: 'Delaware MSA law with EU SCCs governed by Ireland Member State law.',
        counterpartyRedlineText: '30-day termination for convenience with full refund.',
        approvedFallbackText: 'New York AAA with EU SCCs governed by Ireland law.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Corporate Standard venue accepted.',
        metricsByStance: {
          counterparty_redline: { governingVenue: 'Munich Local Court', terminationForConvenienceDays: 30 },
          approved_fallback: { governingVenue: 'New York AAA / Ireland SCC', terminationForConvenienceDays: null },
          corporate_standard: { governingVenue: 'Delaware / Ireland SCC', terminationForConvenienceDays: null }
        }
      },
      {
        clauseId: 'data_residency',
        sectionRef: '§ 6.2',
        title: 'Data Residency & EU SCC 2021 Controls',
        playbookPageId: 'CONF-PB-602',
        playbookTitle: 'Global Privacy, SCCs & Sub-Processor Residency v4.0',
        playbookSection: 'Section 6.2 — Cross-Border Transfer Safeguards',
        stance: 'counterparty_redline',
        corporateStandardText:
          'EU-Frankfurt production pinning + EU 2021 SCCs (Module 2) + 30-day sub-processor notice.',
        counterpartyRedlineText:
          'Strips EU 2021 SCC Module 2 annex and mandates unconditional customer veto over all cloud sub-processors with unannounced physical datacenter audits.',
        approvedFallbackText:
          'EU-Frankfurt pinning + EU 2021 SCCs (Module 2) + 30-day sub-processor objection right + annual ISO 27001 / SOC2 Type II report review.',
        diffDeletions: ['EU 2021 SCCs (Module 2)', '30-day sub-processor notice'],
        diffInsertions: ['strips EU 2021 SCC Module 2 annex', 'unannounced physical datacenter audits'],
        fallbackGuidance:
          'EU 2021 SCCs are non-negotiable for GDPR cross-border transfers; offer SOC2/ISO audit fallback + EU-Frankfurt pinning.',
        metricsByStance: {
          counterparty_redline: { euScc2021Included: false, approvedDataResidency: false },
          approved_fallback: { euScc2021Included: true, approvedDataResidency: true },
          corporate_standard: { euScc2021Included: true, approvedDataResidency: true }
        }
      }
    ],
    precedents: [
      {
        precedentId: 'PREC-2026-081',
        jiraIssueKey: 'LEGAL-590',
        customerName: 'Rheinland Freight AG',
        signedQuarter: 'Q4 2026',
        acvUsd: 235000,
        clauseId: 'data_residency',
        approvedStance: 'approved_fallback',
        outcomeSummary: 'Retained EU 2021 SCC Module 2 + EU-Frankfurt pinning; replaced physical audits with SOC2/ISO attestation.',
        approverName: 'Priya Nair',
        approverRole: 'SECURITY_COUNSEL',
        confluencePlaybookPageId: 'CONF-PB-602',
        dealUrn: 'tg:deal:dpa-2026-rhn-07',
        issueUrn: 'tg:issue:LEGAL-590',
        playbookUrn: 'tg:page:CONF-PB-602',
        approverUrn: 'tg:user:priya-nair-seccounsel'
      }
    ]
  },
  {
    contractId: 'MSA-2026-VRD-04',
    jiraIssueKey: 'LEGAL-651',
    projectKey: 'LEGAL',
    counterpartyName: 'Veridian Health Systems',
    documentType: 'Enterprise SaaS MSA',
    segment: 'Healthcare Enterprise',
    acvUsd: 340000,
    termMonths: 36,
    tcvUsd: 1020000,
    targetCloseDate: '2026-12-12',
    contractUrn: 'tg:deal:msa-2026-vrd-04',
    requester: {
      accountId: '557058:ae-sarah-kim',
      displayName: 'Sarah Kim',
      role: 'Healthcare Account Executive',
      teamUrn: 'tg:team:healthcare-sales',
      userUrn: 'tg:user:sarah-kim-ae'
    },
    designatedCounsel: [
      COUNSEL_DIRECTORY.gc_claire,
      COUNSEL_DIRECTORY.fin_marcus
    ],
    clauses: [
      {
        clauseId: 'liability_cap',
        sectionRef: '§ 8.1',
        title: 'Aggregate Liability Cap & Super-Cap',
        playbookPageId: 'CONF-PB-801',
        playbookTitle: 'Commercial Liability & Super-Cap Playbook v4.2',
        playbookSection: 'Section 8.1 — Financial Exposure Ceiling',
        stance: 'approved_fallback',
        corporateStandardText: '1.0x ACV general cap ($340,000), 2.0x ACV super-cap ($680,000).',
        counterpartyRedlineText: 'Uncapped HIPAA/MSA liability.',
        approvedFallbackText: '2.0x ACV general cap ($680,000) + 3.0x ACV HIPAA/Data super-cap ($1,020,000).',
        diffDeletions: ['1.0x ACV general cap ($340,000)'],
        diffInsertions: ['2.0x ACV general cap + 3.0x ACV super-cap ($1,020,000)'],
        fallbackGuidance: 'Signed off by GC and VP Finance via SHA-256 quorum ledger.',
        metricsByStance: {
          counterparty_redline: { liabilityCapMultiple: null, superCapMultiple: null },
          approved_fallback: { liabilityCapMultiple: 2.0, superCapMultiple: 3.0 },
          corporate_standard: { liabilityCapMultiple: 1.0, superCapMultiple: 2.0 }
        }
      },
      {
        clauseId: 'ip_indemnity',
        sectionRef: '§ 9.2',
        title: 'IP Indemnification Symmetry',
        playbookPageId: 'CONF-PB-902',
        playbookTitle: 'Intellectual Property & Indemnity Playbook v3.8',
        playbookSection: 'Section 9.2 — Mutual Defense Obligations',
        stance: 'corporate_standard',
        corporateStandardText: 'Mutual third-party IP indemnification with standard carve-outs.',
        counterpartyRedlineText: 'Unilateral vendor IP indemnity.',
        approvedFallbackText: 'Mutual IP indemnity tied to super-cap.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Cleared under Corporate Standard.',
        metricsByStance: {
          counterparty_redline: { ipIndemnityMutual: false },
          approved_fallback: { ipIndemnityMutual: true },
          corporate_standard: { ipIndemnityMutual: true }
        }
      },
      {
        clauseId: 'ai_data_rights',
        sectionRef: '§ 5.4',
        title: 'AI Model Training & Publicity Rights',
        playbookPageId: 'CONF-PB-504',
        playbookTitle: 'AI Governance & Customer Data Rights Standard v2.5',
        playbookSection: 'Section 5.4 — Zero Foundation-Model Training',
        stance: 'corporate_standard',
        corporateStandardText: 'Strict zero AI model training on PHI/Customer Data; written consent for logos.',
        counterpartyRedlineText: 'Unrestricted benchmark rights.',
        approvedFallbackText: 'Zero AI training; anonymized performance diagnostics only.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Cleared under Corporate Standard.',
        metricsByStance: {
          counterparty_redline: { aiTrainingAllowed: true, unilateralPublicity: true },
          approved_fallback: { aiTrainingAllowed: false, unilateralPublicity: false },
          corporate_standard: { aiTrainingAllowed: false, unilateralPublicity: false }
        }
      },
      {
        clauseId: 'breach_sla',
        sectionRef: '§ 7.3',
        title: 'Security Breach Notification SLA',
        playbookPageId: 'CONF-PB-703',
        playbookTitle: 'InfoSec Incident Response & DPA Playbook v5.1',
        playbookSection: 'Section 7.3 — Notification Window',
        stance: 'corporate_standard',
        corporateStandardText: '72-hour notification after confirmed unauthorized PHI/Data breach.',
        counterpartyRedlineText: '12-hour unconfirmed alert SLA.',
        approvedFallbackText: '36-hour post-confirmation breach notice.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Cleared under Corporate Standard.',
        metricsByStance: {
          counterparty_redline: { breachNoticeHours: 12 },
          approved_fallback: { breachNoticeHours: 36 },
          corporate_standard: { breachNoticeHours: 72 }
        }
      },
      {
        clauseId: 'venue_termination',
        sectionRef: '§ 12.1',
        title: 'Governing Venue & Termination for Convenience',
        playbookPageId: 'CONF-PB-121',
        playbookTitle: 'Revenue Recognition & Commercial Venue Policy v3.4',
        playbookSection: 'Section 12.1 — Committed Term & Forum',
        stance: 'corporate_standard',
        corporateStandardText: 'Delaware law; committed 36-month term with no termination for convenience.',
        counterpartyRedlineText: '30-day termination for convenience.',
        approvedFallbackText: 'New York AAA; 24-month committed term.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Cleared under Corporate Standard.',
        metricsByStance: {
          counterparty_redline: { governingVenue: 'Boston Arbitration', terminationForConvenienceDays: 30 },
          approved_fallback: { governingVenue: 'New York AAA', terminationForConvenienceDays: null },
          corporate_standard: { governingVenue: 'Delaware State/Federal', terminationForConvenienceDays: null }
        }
      },
      {
        clauseId: 'data_residency',
        sectionRef: '§ 6.2',
        title: 'Data Residency & EU SCC 2021 Controls',
        playbookPageId: 'CONF-PB-602',
        playbookTitle: 'Global Privacy, SCCs & Sub-Processor Residency v4.0',
        playbookSection: 'Section 6.2 — Cross-Border Transfer Safeguards',
        stance: 'corporate_standard',
        corporateStandardText: 'US-East HIPAA-isolated cluster with EU 2021 SCCs Schedule attached.',
        counterpartyRedlineText: 'Bare-metal hosting without SCCs.',
        approvedFallbackText: 'Logical region pinning + 2021 SCCs.',
        diffDeletions: [],
        diffInsertions: [],
        fallbackGuidance: 'Cleared under Corporate Standard.',
        metricsByStance: {
          counterparty_redline: { euScc2021Included: false, approvedDataResidency: false },
          approved_fallback: { euScc2021Included: true, approvedDataResidency: true },
          corporate_standard: { euScc2021Included: true, approvedDataResidency: true }
        }
      }
    ],
    precedents: [
      {
        precedentId: 'PREC-2026-090',
        jiraIssueKey: 'LEGAL-603',
        customerName: 'Cascade Medical Network',
        signedQuarter: 'Q4 2026',
        acvUsd: 360000,
        clauseId: 'liability_cap',
        approvedStance: 'approved_fallback',
        outcomeSummary: 'Approved 2.0x/3.0x HIPAA super-cap with GC and VP Finance dual signature.',
        approverName: 'Claire Whitmore',
        approverRole: 'GENERAL_COUNSEL',
        confluencePlaybookPageId: 'CONF-PB-801',
        dealUrn: 'tg:deal:msa-2026-cas-11',
        issueUrn: 'tg:issue:LEGAL-603',
        playbookUrn: 'tg:page:CONF-PB-801',
        approverUrn: 'tg:user:claire-whitmore-gc'
      }
    ]
  }
];

export function cloneContracts(): ContractDealRecord[] {
  return JSON.parse(JSON.stringify(SEED_CONTRACTS)) as ContractDealRecord[];
}

export function findContractByKeyOrId(
  contracts: ContractDealRecord[],
  keyOrId?: string | null
): ContractDealRecord {
  const normalized = (keyOrId ?? '').trim().toUpperCase();
  if (!normalized) {
    return contracts[0];
  }
  const found = contracts.find(
    (c) =>
      c.contractId.toUpperCase() === normalized ||
      c.jiraIssueKey.toUpperCase() === normalized ||
      c.counterpartyName.toUpperCase().includes(normalized)
  );
  return found ?? contracts[0];
}
