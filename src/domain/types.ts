export type DistrictId =
  | 'city-hall'
  | 'innovation'
  | 'developer'
  | 'flare'
  | 'capital'
  | 'marketplace'
  | 'legal'
  | 'hq'
  | 'vca-auth'
  | 'genie-portal'
  | 'admin';

export type CountryCode = 'CA' | 'US';

export type CoverageStatus =
  | 'Verified Core'
  | 'Assisted Official Handoff'
  | 'Research Required';

export type ExecutionMode =
  | 'MODE_A_OFFICIAL_API'
  | 'MODE_B_AUTHORIZED_PROVIDER'
  | 'MODE_C_ASSISTED_OFFICIAL_FILING'
  | 'MODE_D_MANUAL_COMPLETION';

export type TaskStatus =
  | 'Not started'
  | 'Information required'
  | 'Research required'
  | 'Draft prepared'
  | 'Under review'
  | 'User approval required'
  | 'Professional review required'
  | 'Ready for submission'
  | 'Submitted'
  | 'Processing'
  | 'Additional information requested'
  | 'Rejected'
  | 'Accepted'
  | 'Verification pending'
  | 'Verified complete'
  | 'Renewal required'
  | 'Expired'
  | 'Blocked'
  | 'Not applicable';

export type IntegrationStatus =
  | 'Not configured'
  | 'Sandbox'
  | 'Connected'
  | 'Verified operational'
  | 'Degraded'
  | 'Disabled';

export interface JurisdictionRule {
  id: string;
  country: CountryCode;
  name: string;
  regionCode: string;
  coverageStatus: CoverageStatus;
  supportedStructures: string[];
  officialPortalName: string;
  officialPortalUrl: string;
  registryGuideUrl: string;
  executionMode: ExecutionMode;
  filingFeeSummary: string;
  annualMaintenanceSummary: string;
  residencyRequirements: string;
  registeredAgentRequired: boolean;
  nameSearchRules: string;
  taxRegistrations: string[];
  annualReportCadence: string;
  beneficialOwnershipNotes: string;
  foreignQualificationNotes: string;
  lastVerified: string;
}

export interface BusinessStructureOption {
  id: string;
  country: CountryCode;
  name: string;
  legalClassification: string;
  taxTreatment: string;
  liabilityProtection: string;
  formationCostRange: string;
  annualCostRange: string;
  residencyNotes: string;
  investmentSuitability: string;
  complexity: 'Low' | 'Moderate' | 'High';
  officialSourceUrl: string;
  notes: string;
}

export interface RegulatoryFlag {
  activity: string;
  regulator: string;
  severity: 'High' | 'Elevated';
  requirement: string;
  sourceUrl: string;
  blocksLiveActivation: boolean;
}

export interface CrossBorderAssessment {
  applicable: boolean;
  scenario: string;
  flags: string[];
  form5472Required: boolean;
  immigrationDisclosure: string;
  requiresProfessionalReview: boolean;
}

export interface IntakeProfile {
  id: string;
  residenceCountry: CountryCode | 'OTHER';
  residenceRegion: string;
  incorporationCountry: CountryCode;
  incorporationJurisdictionId: string;
  operatingLocations: string[];
  proposedName: string;
  businessActivities: string;
  founderCount: number;
  ownerCount: number;
  expectedAnnualRevenueCad: number;
  expectedEmployees: number;
  startupBudgetCad: number;
  targetCustomers: string;
  operationModel: 'Online' | 'Physical' | 'Hybrid';
  plansToRaiseCapital: boolean;
  hasIntellectualProperty: boolean;
  cryptoActivities: string[];
  flareProtocols: string[];
  requiresPaymentProcessing: boolean;
  crossBorderOperations: boolean;
  updatedAt: string;
}

export interface BusinessIdea {
  id: string;
  title: string;
  problemStatement: string;
  targetCustomer: string;
  proposedSolution: string;
  flareProtocols: string[];
  opportunitySourceId?: string;
  status: 'Hypothesis' | 'Validated' | 'Promoted';
  createdAt: string;
}

export interface AgentEvaluation {
  agentRole: string;
  summary: string;
  sourcedFacts: string[];
  estimatesAndAssumptions: string[];
  risks: string[];
  confidence: 'Low' | 'Medium' | 'High';
  recommendedAction: string;
}

export interface ValidationReport {
  id: string;
  ideaId: string;
  generatedAt: string;
  overallFeasibilityNote: string;
  disclaimer: string;
  sources: { title: string; url: string }[];
  agentEvaluations: AgentEvaluation[];
  recommendedNextActions: string[];
}

export interface BusinessProject {
  id: string;
  name: string;
  ideaId?: string;
  jurisdictionId: string;
  structureId: string;
  flareClassification: string;
  stage: 'Concept' | 'MVP' | 'Formation Prepared' | 'Operational';
  regulatoryRiskStatus: 'Clear' | 'Review Required';
  regulatoryFlags: RegulatoryFlag[];
  createdAt: string;
}

export interface GeneratedDocument {
  id: string;
  title: string;
  docType: string;
  jurisdictionId: string;
  status: 'Draft' | 'Reviewed' | 'Authorized for Handoff';
  version: number;
  officialSourceUrl: string;
  createdAt: string;
  content: string;
}

export interface IncorporationApplication {
  id: string;
  businessId: string;
  jurisdictionId: string;
  structureId: string;
  proposedName: string;
  numberedOption: boolean;
  nuansReference?: string;
  registeredOfficeAddress: string;
  directors: string[];
  incorporators: string[];
  shareholders: string[];
  shareStructure: string;
  executionMode: ExecutionMode;
  taskStatus: TaskStatus;
  governmentFeeEstimate: string;
  vcaServiceFee: string;
  userAuthorizedSubmission: boolean;
  officialReferenceNumber?: string;
  documents: GeneratedDocument[];
  auditLog: { timestamp: string; action: string; actor: string }[];
  updatedAt: string;
}

export interface ComplianceTask {
  id: string;
  businessId: string;
  jurisdictionId: string;
  title: string;
  category: 'Registry' | 'Tax' | 'Licensing' | 'Governance' | 'Beneficial Ownership';
  dueDate: string;
  status: TaskStatus;
  sourceUrl: string;
  notes: string;
}

export interface FinancialAssumptions {
  monthlyCustomersStart: number;
  monthlyCustomerGrowthPct: number;
  arpuMonthlyCad: number;
  cogsPct: number;
  monthlyFixedOpExCad: number;
  initialCapitalCad: number;
  actualRecordedRevenueCad: number;
}

export interface MonthlyProjectionRow {
  month: number;
  customers: number;
  projectedRevenueCad: number;
  cogsCad: number;
  grossProfitCad: number;
  fixedOpExCad: number;
  netProfitCad: number;
  cumulativeCashCad: number;
}

export interface AIAgentWorker {
  avatarAccent?: string;
  citizen?: { workplace: string; personality: 'Analytical'|'Collaborative'|'Creative'|'Direct'; schedule: 'Office hours'|'Night shift'|'Flexible'; memory: string; duties: string };
  id: string;
  name: string;
  roleTitle: string;
  specialty: string;
  permissions: string[];
  requiresHumanApprovalFor: string[];
  monthlyBudgetCapCad: number;
  spentCad: number;
  status: 'Idle' | 'Working' | 'Awaiting Approval';
  lastDeliverable?: string;
}

export interface AgentTask {
  id: string;
  agentId: string;
  title: string;
  prompt: string;
  status: TaskStatus;
  deliverable?: string;
  createdAt: string;
}

export interface MarketplaceListing {
  id: string;
  sellerBusiness: string;
  title: string;
  category: string;
  priceCad: number;
  flareProtocolTag: string;
  mode: 'Sandbox Test Mode';
  description: string;
  verifiedCredentialRequired: boolean;
}

export interface CorporatePassport {
  genesisBusinessId: string;
  legalName: string;
  jurisdictionId: string;
  entityType: string;
  verificationStatus: 'Unverified Draft' | 'Pending Official Evidence' | 'Verified Credential Active';
  walletAddress?: string;
  walletSignatureVerified: boolean;
  publicContractAddresses: string[];
  credentialHistory: { type: string; issuedAt: string; status: string }[];
  privacyNotice: string;
}

export interface OnboardingPathChoice {
  id: 'have-idea' | 'discover-opportunity' | 'existing-business';
  title: string;
  subtitle: string;
  targetDistrict: DistrictId;
}

export interface PlayerProgression {
  level: number;
  levelTitle: string;
  xp: number;
  nextLevelXp: number;
  completedMilestones: string[];
}

export interface DevProjectArtifact {
  id: string;
  name: string;
  projectType: 'Web App' | 'API Service' | 'Smart Contract' | 'AI Agent Workflow';
  prompt: string;
  files: { path: string; language: string; content: string }[];
  securityChecklist: { check: string; status: 'Pass' | 'Review Required' }[];
  createdAt: string;
}

export interface FlareNetworkSnapshot {
  network: 'coston2' | 'mainnet';
  chainId: number;
  nativeCurrency: string;
  rpcUrl: string;
  blockNumber: string;
  gasPriceGwei: string;
  fetchedAt: string;
  status: IntegrationStatus;
  error?: string;
}

export interface FtsoPriceFeed {
  symbol: string;
  feedId: string;
  priceUsd: number;
  decimals: number;
  timestamp: number;
  isStale: boolean;
  sourceLabel: 'Official FTSOv2 Coston2' | 'Reference Market Snapshot (RPC Fallback)';
}
