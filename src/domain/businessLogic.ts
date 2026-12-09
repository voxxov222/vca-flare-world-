import { evaluateCrossBorder, evaluateRegulatoryRisk, getJurisdictionById } from './jurisdictions';
import type {
  AIAgentWorker,
  BusinessProject,
  ComplianceTask,
  FinancialAssumptions,
  GeneratedDocument,
  IncorporationApplication,
  IntakeProfile,
  MarketplaceListing,
  MonthlyProjectionRow,
  PlayerProgression,
  TaskStatus,
} from './types';

export const PROGRESSION_LEVELS = [
  { level: 1, title: 'Explorer', minXp: 0 },
  { level: 2, title: 'Innovator', minXp: 150 },
  { level: 3, title: 'Founder', minXp: 350 },
  { level: 4, title: 'Business Operator', minXp: 650 },
  { level: 5, title: 'Verified Entrepreneur', minXp: 1050 },
  { level: 6, title: 'CEO', minXp: 1550 },
  { level: 7, title: 'Enterprise', minXp: 2150 },
  { level: 8, title: 'Ecosystem Leader', minXp: 3000 },
];

export function calculateProgression(params: {
  exploredDistrictsCount: number;
  savedIdeasCount: number;
  validatedReportsCount: number;
  projectsCount: number;
  incorporationAppsPrepared: number;
  walletSignatureVerified: boolean;
  verifiedCorporateCredentialsCount: number;
  aiTasksCompletedCount: number;
  deployedContractsCount: number;
}): PlayerProgression {
  const milestones: string[] = ['Onboarding completed'];
  let xp = 50;

  if (params.exploredDistrictsCount >= 2) {
    xp += 60;
    milestones.push('Explored multiple Genesis City districts');
  }
  if (params.savedIdeasCount >= 1) {
    xp += 90;
    milestones.push('Submitted business idea');
  }
  if (params.validatedReportsCount >= 1) {
    xp += 120;
    milestones.push('Completed multi-agent AI market validation');
  }
  if (params.projectsCount >= 1) {
    xp += 150;
    milestones.push('Created persistent Business Project');
  }
  if (params.incorporationAppsPrepared >= 1) {
    xp += 200;
    milestones.push('Prepared jurisdiction-verified formation package');
  }
  if (params.walletSignatureVerified) {
    xp += 180;
    milestones.push('Verified Flare wallet ownership via signed challenge');
  }
  if (params.deployedContractsCount >= 1) {
    xp += 200;
    milestones.push('Generated & verified Coston2 smart contract workflow');
  }
  if (params.aiTasksCompletedCount >= 1) {
    xp += 120;
    milestones.push('Executed AI workforce deliverable');
  }
  if (params.verifiedCorporateCredentialsCount >= 1) {
    xp += 450;
    milestones.push('Verified official corporate identity');
  }

  let current = PROGRESSION_LEVELS[0];
  let next = PROGRESSION_LEVELS[1];
  for (let i = 0; i < PROGRESSION_LEVELS.length; i++) {
    if (xp >= PROGRESSION_LEVELS[i].minXp) {
      current = PROGRESSION_LEVELS[i];
      next = PROGRESSION_LEVELS[i + 1] ?? PROGRESSION_LEVELS[i];
    }
  }

  return {
    level: current.level,
    levelTitle: current.title,
    xp,
    nextLevelXp: next.minXp,
    completedMilestones: milestones,
  };
}

export function calculateFinancialModel(assumptions: FinancialAssumptions): {
  rows: MonthlyProjectionRow[];
  breakEvenMonth: number | null;
  year1ProjectedRevenueCad: number;
  year1NetProfitCad: number;
} {
  const rows: MonthlyProjectionRow[] = [];
  let customers = Math.max(0, assumptions.monthlyCustomersStart);
  let cumulativeCash = assumptions.initialCapitalCad;
  let breakEvenMonth: number | null = null;
  let year1Rev = 0;
  let year1Net = 0;

  for (let month = 1; month <= 36; month++) {
    if (month > 1) {
      customers = customers * (1 + assumptions.monthlyCustomerGrowthPct / 100);
    }
    const roundedCustomers = Math.round(customers);
    const projectedRevenue = Math.round(roundedCustomers * assumptions.arpuMonthlyCad);
    const cogs = Math.round(projectedRevenue * (assumptions.cogsPct / 100));
    const grossProfit = projectedRevenue - cogs;
    const netProfit = grossProfit - assumptions.monthlyFixedOpExCad;
    cumulativeCash += netProfit;

    if (breakEvenMonth === null && netProfit >= 0 && projectedRevenue > 0) {
      breakEvenMonth = month;
    }
    if (month <= 12) {
      year1Rev += projectedRevenue;
      year1Net += netProfit;
    }

    rows.push({
      month,
      customers: roundedCustomers,
      projectedRevenueCad: projectedRevenue,
      cogsCad: cogs,
      grossProfitCad: grossProfit,
      fixedOpExCad: assumptions.monthlyFixedOpExCad,
      netProfitCad: netProfit,
      cumulativeCashCad: Math.round(cumulativeCash),
    });
  }

  return {
    rows,
    breakEvenMonth,
    year1ProjectedRevenueCad: year1Rev,
    year1NetProfitCad: year1Net,
  };
}

export function transitionTaskStatus(
  current: TaskStatus,
  next: TaskStatus,
  options: { evidenceVerified?: boolean; userApproved?: boolean } = {},
): { allowed: boolean; status: TaskStatus; reason?: string } {
  if (next === 'Verified complete' && !options.evidenceVerified) {
    return {
      allowed: false,
      status: current,
      reason: 'Cannot transition to Verified complete without independently verified official evidence.',
    };
  }
  if ((next === 'Submitted' || next === 'Ready for submission') && !options.userApproved) {
    return {
      allowed: false,
      status: current,
      reason: 'Explicit user authorization is required before marking Ready for submission or Submitted.',
    };
  }
  return { allowed: true, status: next };
}

export function generateJurisdictionDocuments(
  app: Pick<
    IncorporationApplication,
    | 'proposedName'
    | 'numberedOption'
    | 'jurisdictionId'
    | 'structureId'
    | 'registeredOfficeAddress'
    | 'directors'
    | 'incorporators'
    | 'shareholders'
    | 'shareStructure'
  >,
  intake?: IntakeProfile,
): GeneratedDocument[] {
  const jurisdiction = getJurisdictionById(app.jurisdictionId);
  const jurName = jurisdiction?.name ?? app.jurisdictionId;
  const sourceUrl = jurisdiction?.officialPortalUrl ?? 'https://www.canada.ca/en/services/business/start.html';
  const now = new Date().toISOString();
  const displayCompanyName = app.numberedOption
    ? `[Numbered Entity Assigned by ${jurName} Registry]`
    : app.proposedName || '[Proposed Entity Name]';

  const crossBorder = intake ? evaluateCrossBorder(intake) : null;
  const regFlags = intake ? evaluateRegulatoryRisk(intake.cryptoActivities) : [];

  const articles = [
    `STATUS: DRAFT — PREPARED FOR REVIEW (NOT AN OFFICIAL GOVERNMENT CERTIFICATE)`,
    `JURISDICTION: ${jurName} (${app.jurisdictionId})`,
    `OFFICIAL SOURCE: ${sourceUrl}`,
    `GENERATED: ${now}`,
    ``,
    `1. ENTITY NAME`,
    `   ${displayCompanyName}`,
    ``,
    `2. LEGAL STRUCTURE`,
    `   ${app.structureId}`,
    ``,
    `3. REGISTERED OFFICE / SERVICE ADDRESS`,
    `   ${app.registeredOfficeAddress || '[Required prior to filing]'}`,
    ``,
    `4. DIRECTORS / MANAGING MEMBERS`,
    `   ${app.directors.length > 0 ? app.directors.join(', ') : '[To be designated]'}`,
    ``,
    `5. INCORPORATORS / ORGANIZERS`,
    `   ${app.incorporators.length > 0 ? app.incorporators.join(', ') : '[To be designated]'}`,
    ``,
    `6. AUTHORIZED SHARE / MEMBERSHIP STRUCTURE`,
    `   ${app.shareStructure || 'Unlimited Class A Common Voting Shares without par value (verify professional tax/legal suitability)'}`,
    ``,
    `7. REGULATORY & CROSS-BORDER NOTES`,
    `   ${regFlags.length > 0 ? regFlags.map((f) => `- FLAG: ${f.activity} (${f.regulator})`).join('\n   ') : '- Standard commercial operations declared.'}`,
    `   ${crossBorder?.applicable ? `- CROSS-BORDER: ${crossBorder.scenario}${crossBorder.form5472Required ? ' (IRS Form 5472 review required)' : ''}` : ''}`,
  ].join('\n');

  const governance = [
    `STATUS: DRAFT GOVERNANCE DOCUMENT — REQUIRES QUALIFIED LEGAL REVIEW`,
    `ENTITY: ${displayCompanyName}`,
    `JURISDICTION: ${jurName}`,
    ``,
    jurisdiction?.country === 'CA'
      ? `CORPORATE BYLAW NO. 1 & ORGANIZATIONAL RESOLUTIONS (DRAFT)`
      : `LLC OPERATING AGREEMENT / CORPORATE BYLAWS (DRAFT)`,
    ``,
    `- Fiscal Year End: December 31 (confirm with CPA/accountant).`,
    `- Banking Resolution: Authorized officers may open a corporate bank account ONLY after official certificate & tax number (CRA BN / IRS EIN) are verified.`,
    `- Securities & Ownership Register: ${app.shareholders.length > 0 ? app.shareholders.join(', ') : '[Initial owners to be recorded upon issuance]'}.`,
    `- AI Workforce & Wallet Policy: AI employees cannot autonomously execute production financial transfers or sign binding legal instruments without human approval.`,
  ].join('\n');

  const bankingReadiness = [
    `CORPORATE BANKING & TAX READINESS PACKAGE (PRE-FILING CHECKLIST)`,
    `ENTITY: ${displayCompanyName}`,
    `JURISDICTION: ${jurName}`,
    ``,
    `Required Official Records Before Bank Account Opening:`,
    `[ ] Certified Articles / Certificate of Incorporation or Formation from ${jurisdiction?.officialPortalName ?? 'Registry'}`,
    `[ ] Tax ID Confirmation: ${jurisdiction?.country === 'CA' ? 'CRA Business Number (BN)' : 'IRS Employer Identification Number (EIN — Free via IRS.gov)'}`,
    `[ ] Signed Organizational Resolutions & Ownership / ISC / Beneficial Ownership Register`,
    `[ ] Government-issued ID for Authorized Signing Officers`,
    ``,
    `NOTE: VCA Genesis never claims a bank account is opened until independently verified.`,
  ].join('\n');

  return [
    {
      id: `doc-articles-${Date.now()}`,
      title: jurisdiction?.country === 'US' && app.structureId.includes('llc')
        ? 'Articles of Organization / Certificate of Formation (Draft)'
        : 'Articles of Incorporation (Draft)',
      docType: 'Formation Instrument',
      jurisdictionId: app.jurisdictionId,
      status: 'Draft',
      version: 1,
      officialSourceUrl: sourceUrl,
      createdAt: now,
      content: articles,
    },
    {
      id: `doc-bylaws-${Date.now() + 1}`,
      title: jurisdiction?.country === 'US' && app.structureId.includes('llc')
        ? 'LLC Operating Agreement & Initial Resolutions (Draft)'
        : 'Corporate Bylaws & Organizational Resolutions (Draft)',
      docType: 'Governance',
      jurisdictionId: app.jurisdictionId,
      status: 'Draft',
      version: 1,
      officialSourceUrl: sourceUrl,
      createdAt: now,
      content: governance,
    },
    {
      id: `doc-banking-${Date.now() + 2}`,
      title: 'Corporate Banking & Tax Readiness Package',
      docType: 'Banking & Compliance',
      jurisdictionId: app.jurisdictionId,
      status: 'Draft',
      version: 1,
      officialSourceUrl: sourceUrl,
      createdAt: now,
      content: bankingReadiness,
    },
  ];
}

export function generateComplianceCalendar(
  businessId: string,
  jurisdictionId: string,
  formationDateIso: string,
): ComplianceTask[] {
  const jur = getJurisdictionById(jurisdictionId);
  const baseDate = new Date(formationDateIso);
  const addDays = (days: number) => {
    const d = new Date(baseDate.getTime() + days * 86400000);
    return d.toISOString().slice(0, 10);
  };

  if (!jur) return [];

  if (jur.country === 'CA') {
    return [
      {
        id: `comp-${businessId}-bn`,
        businessId,
        jurisdictionId,
        title: 'Confirm CRA Business Number (BN) & GST/HST Threshold',
        category: 'Tax',
        dueDate: addDays(14),
        status: 'Not started',
        sourceUrl: 'https://www.canada.ca/en/revenue-agency.html',
        notes: 'Register only accounts actually needed (Corporate RC, GST/HST RT if >$30k or voluntary, Payroll RP only when hiring).',
      },
      {
        id: `comp-${businessId}-bizpal`,
        businessId,
        jurisdictionId,
        title: 'Verify Federal, Provincial & Municipal Licences via BizPaL',
        category: 'Licensing',
        dueDate: addDays(21),
        status: 'Not started',
        sourceUrl: 'https://ised-isde.canada.ca/site/bizpal/en',
        notes: 'Includes home-based business and municipal permit checks.',
      },
      {
        id: `comp-${businessId}-isc`,
        businessId,
        jurisdictionId,
        title: 'Maintain Individuals with Significant Control (ISC) & Minute Book',
        category: 'Beneficial Ownership',
        dueDate: addDays(30),
        status: 'Not started',
        sourceUrl: jur.officialPortalUrl,
        notes: jur.beneficialOwnershipNotes,
      },
      {
        id: `comp-${businessId}-annual`,
        businessId,
        jurisdictionId,
        title: `File ${jur.name} Annual Corporate Return (Distinct from CRA T2)`,
        category: 'Registry',
        dueDate: addDays(365),
        status: 'Not started',
        sourceUrl: jur.officialPortalUrl,
        notes: jur.annualReportCadence,
      },
      {
        id: `comp-${businessId}-t2`,
        businessId,
        jurisdictionId,
        title: 'File Corporate Income Tax Return (CRA T2)',
        category: 'Tax',
        dueDate: addDays(540),
        status: 'Not started',
        sourceUrl: 'https://www.canada.ca/en/revenue-agency.html',
        notes: 'Separate from corporate registry annual return; due 6 months after fiscal year-end.',
      },
    ];
  }

  return [
    {
      id: `comp-${businessId}-ein`,
      businessId,
      jurisdictionId,
      title: 'Obtain Free IRS Employer Identification Number (EIN)',
      category: 'Tax',
      dueDate: addDays(7),
      status: 'Not started',
      sourceUrl: 'https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number',
      notes: 'Direct IRS online application is free; international founders without SSN/ITIN use Form SS-4 fax/mail or phone procedure.',
    },
    {
      id: `comp-${businessId}-boi`,
      businessId,
      jurisdictionId,
      title: 'Check Current FinCEN BOI Applicability & Exemptions',
      category: 'Beneficial Ownership',
      dueDate: addDays(21),
      status: 'Research required',
      sourceUrl: 'https://www.fincen.gov/boi',
      notes: jur.beneficialOwnershipNotes,
    },
    {
      id: `comp-${businessId}-statetax`,
      businessId,
      jurisdictionId,
      title: `Register ${jur.name} State Tax / Sales Permit / Employer Accounts`,
      category: 'Tax',
      dueDate: addDays(30),
      status: 'Not started',
      sourceUrl: jur.officialPortalUrl,
      notes: jur.taxRegistrations.join(' · '),
    },
    {
      id: `comp-${businessId}-ra`,
      businessId,
      jurisdictionId,
      title: `Renew ${jur.name} Registered Agent & State Annual Report`,
      category: 'Registry',
      dueDate: addDays(365),
      status: 'Not started',
      sourceUrl: jur.officialPortalUrl,
      notes: `${jur.annualReportCadence} (${jur.annualMaintenanceSummary})`,
    },
  ];
}

export const INITIAL_AI_WORKFORCE: AIAgentWorker[] = [
  {
    id: 'agent-cto',
    name: 'Kaelen Vance',
    roleTitle: 'Chief Technology Officer',
    specialty: 'Flare Architecture, Smart Contracts & Security',
    permissions: ['Read project specs', 'Draft architecture', 'Generate Coston2 code'],
    requiresHumanApprovalFor: ['Mainnet deployment', 'External API spend', 'Production secret access'],
    monthlyBudgetCapCad: 200,
    spentCad: 0,
    status: 'Idle',
  },
  {
    id: 'agent-research',
    name: 'Nadia Chen',
    roleTitle: 'Research Analyst',
    specialty: 'Market Sizing, Competitor Analysis & Official Docs',
    permissions: ['Search official sources', 'Draft validation memos', 'Summarize regulations'],
    requiresHumanApprovalFor: ['Paid data purchases', 'External customer outreach'],
    monthlyBudgetCapCad: 120,
    spentCad: 0,
    status: 'Idle',
  },
  {
    id: 'agent-cfo',
    name: 'Marcus Thorne',
    roleTitle: 'Chief Financial Officer',
    specialty: 'Unit Economics, Cash Flow & Grant Preparation',
    permissions: ['Build financial models', 'Export CSV ledgers', 'Audit expense assumptions'],
    requiresHumanApprovalFor: ['Bank transfers', 'Tax elections (Form 2553 / 8832)', 'Invoice issuance'],
    monthlyBudgetCapCad: 150,
    spentCad: 0,
    status: 'Idle',
  },
  {
    id: 'agent-legal',
    name: 'Elena Morales',
    roleTitle: 'Legal Research Assistant',
    specialty: 'Canada/US Filing Checklists & Regulatory Flags',
    permissions: ['Prepare draft templates', 'Flag FINTRAC/FinCEN/SEC triggers', 'Track deadlines'],
    requiresHumanApprovalFor: ['Legal advice sign-off', 'Signing filings', 'Government submissions'],
    monthlyBudgetCapCad: 150,
    spentCad: 0,
    status: 'Idle',
  },
];

export const SEED_MARKETPLACE_LISTINGS: MarketplaceListing[] = [
  {
    id: 'mkt-1',
    sellerBusiness: 'VCA Labs Reference Studio (Demo)',
    title: 'Coston2 FTSOv2 Price Oracle Adapter Package',
    category: 'Blockchain Infrastructure',
    priceCad: 450,
    flareProtocolTag: 'FTSOv2',
    mode: 'Sandbox Test Mode',
    description: 'Production TypeScript & Solidity consumer contract template with stale-feed protection and decimal normalization.',
    verifiedCredentialRequired: true,
  },
  {
    id: 'mkt-2',
    sellerBusiness: 'NorthStar Compliance Ops (Demo)',
    title: 'Canada Federal + Alberta Corporate Minute Book Setup',
    category: 'Corporate Documentation',
    priceCad: 290,
    flareProtocolTag: 'VCA Corporate Passport',
    mode: 'Sandbox Test Mode',
    description: 'Guided checklist and draft organizational resolutions prepared for human legal review.',
    verifiedCredentialRequired: false,
  },
  {
    id: 'mkt-3',
    sellerBusiness: 'SlabVerify Collective (Demo)',
    title: 'NFC Collectible Provenance & Hash Attestation API',
    category: 'Authentication & Data',
    priceCad: 199,
    flareProtocolTag: 'VCA Oracle · FDC',
    mode: 'Sandbox Test Mode',
    description: 'REST API verifying physical slab NFC signatures and anchoring SHA-256 provenance hashes on Flare Coston2.',
    verifiedCredentialRequired: true,
  },
];

export const DEFAULT_PROJECTS: BusinessProject[] = [];
