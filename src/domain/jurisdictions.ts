import type {
  BusinessStructureOption,
  CrossBorderAssessment,
  IntakeProfile,
  JurisdictionRule,
  RegulatoryFlag,
} from './types';

export const CANADIAN_JURISDICTIONS: JurisdictionRule[] = [
  {
    id: 'ca-federal',
    country: 'CA',
    name: 'Canada Federal (Corporations Canada)',
    regionCode: 'FED',
    coverageStatus: 'Verified Core',
    supportedStructures: ['Federal Corporation', 'Nonprofit Corporation', 'Cooperative'],
    officialPortalName: 'Corporations Canada Online Filing Centre',
    officialPortalUrl: 'https://ised-isde.canada.ca/site/corporations-canada/en',
    registryGuideUrl: 'https://www.canada.ca/en/services/business/start/register-with-gov.html',
    executionMode: 'MODE_C_ASSISTED_OFFICIAL_FILING',
    filingFeeSummary: '$200 CAD online filing fee (Corporations Canada; verify current schedule before payment)',
    annualMaintenanceSummary: '$12 CAD online annual return (separate from CRA T2 corporate tax return)',
    residencyRequirements: 'At least 25% of directors must be resident Canadians (or at least 1 if fewer than 4 directors).',
    registeredAgentRequired: false,
    nameSearchRules: 'NUANS Name Search Report required for named corporations; numbered corporations (e.g., 12345678 Canada Inc.) available without NUANS.',
    taxRegistrations: ['CRA Business Number (BN)', 'Corporate Income Tax (RC)', 'GST/HST (RT) if >$30k taxable supplies', 'Payroll (RP) if hiring'],
    annualReportCadence: 'Annual return due within 60 days following incorporation anniversary (separate from tax return).',
    beneficialOwnershipNotes: 'Individuals with Significant Control (ISC) register required for CBCA corporations.',
    foreignQualificationNotes: 'Federal incorporation grants name protection nationwide, but extra-provincial registration is still required in each province/territory where business is carried on.',
    lastVerified: '2026-12-01',
  },
  {
    id: 'ca-ab',
    country: 'CA',
    name: 'Alberta',
    regionCode: 'AB',
    coverageStatus: 'Verified Core',
    supportedStructures: ['Provincial Corporation', 'Sole Proprietorship', 'General Partnership', 'Limited Partnership', 'Limited Liability Partnership', 'Nonprofit'],
    officialPortalName: 'Alberta Corporate Registry (Authorized Registry Agent)',
    officialPortalUrl: 'https://www.alberta.ca/incorporate-alberta-corporation',
    registryGuideUrl: 'https://www.alberta.ca/find-business-registry',
    executionMode: 'MODE_B_AUTHORIZED_PROVIDER',
    filingFeeSummary: '$275 CAD government fee + authorized registry agent service fee (varies by agent)',
    annualMaintenanceSummary: 'Annual return filed via authorized Alberta registry agent (varies by agent)',
    residencyRequirements: 'Alberta removed the Canadian residency requirement for directors of Alberta corporations (verify current ABCA rules).',
    registeredAgentRequired: false,
    nameSearchRules: 'Alberta NUANS report required for named corporations; numbered corporations (e.g., 1234567 Alberta Ltd.) available.',
    taxRegistrations: ['CRA Business Number', 'Alberta Corporate Income Tax (TRA)', 'GST (5% federal; no provincial retail sales tax)', 'WCB-Alberta if applicable'],
    annualReportCadence: 'Annual return due by the end of the month following the incorporation anniversary month.',
    beneficialOwnershipNotes: 'Maintain accurate shareholder & central securities register at the Alberta registered office.',
    foreignQualificationNotes: 'Must register extra-provincially when operating in other Canadian provinces; Alberta offers NWPTA streamlined reciprocity with BC, SK, MB.',
    lastVerified: '2026-12-01',
  },
  {
    id: 'ca-bc',
    country: 'CA',
    name: 'British Columbia',
    regionCode: 'BC',
    coverageStatus: 'Assisted Official Handoff',
    supportedStructures: ['Provincial Corporation', 'Sole Proprietorship', 'General Partnership', 'Limited Partnership', 'LLP'],
    officialPortalName: 'BC Registries and Online Services',
    officialPortalUrl: 'https://www2.gov.bc.ca/gov/content/employment-business/business/managing-a-business/permits-licences/businesses-incorporating-companies',
    registryGuideUrl: 'https://ised-isde.canada.ca/site/bizpal/en',
    executionMode: 'MODE_C_ASSISTED_OFFICIAL_FILING',
    filingFeeSummary: '$350 CAD incorporation fee + $30 name request (verify current BC Registry schedule)',
    annualMaintenanceSummary: '$43.39 CAD annual report',
    residencyRequirements: 'No Canadian residency requirement for BCBCA directors.',
    registeredAgentRequired: false,
    nameSearchRules: 'BC Name Request approval required unless incorporating a numbered company.',
    taxRegistrations: ['CRA Business Number', 'BC Provincial Sales Tax (PST)', 'WorkSafeBC'],
    annualReportCadence: 'Annual report due within 2 months of incorporation anniversary.',
    beneficialOwnershipNotes: 'BC Transparency Register of significant individuals required for private BC companies.',
    foreignQualificationNotes: 'NWPTA reciprocity available with AB, SK, MB.',
    lastVerified: '2026-12-01',
  },
  {
    id: 'ca-on',
    country: 'CA',
    name: 'Ontario',
    regionCode: 'ON',
    coverageStatus: 'Assisted Official Handoff',
    supportedStructures: ['Provincial Corporation', 'Sole Proprietorship', 'General Partnership', 'Limited Partnership', 'LLP'],
    officialPortalName: 'Ontario Business Registry',
    officialPortalUrl: 'https://www.ontario.ca/page/ontario-business-registry',
    registryGuideUrl: 'https://ised-isde.canada.ca/site/bizpal/en',
    executionMode: 'MODE_C_ASSISTED_OFFICIAL_FILING',
    filingFeeSummary: '$300 CAD Articles of Incorporation (verify current Ontario fee schedule)',
    annualMaintenanceSummary: 'Ontario Annual Return via Ontario Business Registry',
    residencyRequirements: 'Ontario removed the Canadian residency requirement for OBCA directors.',
    registeredAgentRequired: false,
    nameSearchRules: 'Ontario-biased NUANS report required for named corporations; numbered corporations available.',
    taxRegistrations: ['CRA Business Number', 'HST (13%)', 'WSIB Ontario', 'Employer Health Tax (if above threshold)'],
    annualReportCadence: 'Annual return due within 6 months after fiscal year end.',
    beneficialOwnershipNotes: 'Register of individuals with significant control required under OBCA.',
    foreignQualificationNotes: 'Extra-provincial licence required for corporations formed outside Ontario unless federally incorporated.',
    lastVerified: '2026-12-01',
  },
  {
    id: 'ca-qc',
    country: 'CA',
    name: 'Quebec',
    regionCode: 'QC',
    coverageStatus: 'Assisted Official Handoff',
    supportedStructures: ['Provincial Corporation', 'Sole Proprietorship', 'General Partnership', 'Limited Partnership'],
    officialPortalName: 'Registraire des entreprises du Québec (REQ)',
    officialPortalUrl: 'https://www.quebec.ca/en/businesses-and-self-employed/starting-business',
    registryGuideUrl: 'https://www.revenuquebec.ca/en/',
    executionMode: 'MODE_C_ASSISTED_OFFICIAL_FILING',
    filingFeeSummary: 'See REQ current incorporation tariff (varies by online vs paper filing)',
    annualMaintenanceSummary: 'REQ Annual Updating Declaration',
    residencyRequirements: 'No Canadian residency requirement for QBCA directors; French-language naming & Charter of the French Language rules apply.',
    registeredAgentRequired: false,
    nameSearchRules: 'French-compliant corporate name required by REQ and OQLF.',
    taxRegistrations: ['CRA Business Number', 'Revenu Québec QST & Corporate Tax', 'CNESST'],
    annualReportCadence: 'Annual updating declaration with REQ (can be combined with Revenu Québec CO-17 where eligible).',
    beneficialOwnershipNotes: 'Ultimate beneficial owner declaration required in REQ.',
    foreignQualificationNotes: 'Any entity doing business in Quebec (including federal corporations) must register with REQ.',
    lastVerified: '2026-12-01',
  },
];

// Remaining Canadian provinces and territories
const OTHER_CA_PROVINCES: [string, string, string, string][] = [
  ['ca-sk', 'SK', 'Saskatchewan', 'https://www.isc.ca/CorporateRegistry/Pages/default.aspx'],
  ['ca-mb', 'MB', 'Manitoba', 'https://companiesoffice.gov.mb.ca/'],
  ['ca-nb', 'NB', 'New Brunswick', 'https://www2.gnb.ca/content/gnb/en/departments/snb/corporate_registry.html'],
  ['ca-ns', 'NS', 'Nova Scotia', 'https://beta.novascotia.ca/programs-and-services/registry-joint-stock-companies'],
  ['ca-pe', 'PE', 'Prince Edward Island', 'https://www.princeedwardisland.ca/en/topic/corporate-registry'],
  ['ca-nl', 'NL', 'Newfoundland and Labrador', 'https://www.gov.nl.ca/dgsnl/registries/companies/'],
  ['ca-yt', 'YT', 'Yukon', 'https://yukon.ca/en/doing-business/business-registration-and-naming'],
  ['ca-nt', 'NT', 'Northwest Territories', 'https://www.justice.gov.nt.ca/en/corporate-registries/'],
  ['ca-nu', 'NU', 'Nunavut', 'https://www.gov.nu.ca/en/business-and-economy/corporate-registries'],
];

for (const [id, regionCode, name, portalUrl] of OTHER_CA_PROVINCES) {
  CANADIAN_JURISDICTIONS.push({
    id,
    country: 'CA',
    name,
    regionCode,
    coverageStatus: 'Assisted Official Handoff',
    supportedStructures: ['Provincial/Territorial Corporation', 'Sole Proprietorship', 'Partnership'],
    officialPortalName: `${name} Corporate Registry`,
    officialPortalUrl: portalUrl,
    registryGuideUrl: 'https://www.canada.ca/en/services/business/start/register-with-gov.html',
    executionMode: 'MODE_D_MANUAL_COMPLETION',
    filingFeeSummary: `Verify current ${name} corporate registry fee schedule on official portal`,
    annualMaintenanceSummary: `${name} annual corporate return`,
    residencyRequirements: `Check ${name} Business Corporations Act director residency rules prior to filing.`,
    registeredAgentRequired: false,
    nameSearchRules: `Name reservation / NUANS check required per ${name} registry.`,
    taxRegistrations: ['CRA Business Number', 'GST/HST or Provincial Sales Tax where applicable'],
    annualReportCadence: `Annual registry return per ${name} statutory anniversary rules.`,
    beneficialOwnershipNotes: 'Maintain statutory ownership registers; consult local registry requirements.',
    foreignQualificationNotes: 'Extra-provincial/territorial registration required when operating outside home jurisdiction.',
    lastVerified: '2026-12-01',
  });
}

const US_PRIORITY_STATES: Record<
  string,
  {
    feeSummary: string;
    annualSummary: string;
    url: string;
    taxNote: string;
    coverage: JurisdictionRule['coverageStatus'];
  }
> = {
  DE: {
    feeSummary: '$110 USD LLC Certificate of Formation / $109+ USD Corp (verify Delaware Division of Corporations)',
    annualSummary: '$300 USD/yr Delaware LLC Alternative Entity Tax; Corporation Franchise Tax varies by shares/assets',
    url: 'https://corp.delaware.gov/howtoform/',
    taxNote: 'Annual Delaware Franchise Tax applies even with $0 revenue. Foreign qualification required in operating state.',
    coverage: 'Verified Core',
  },
  WY: {
    feeSummary: '$100 USD LLC Articles of Organization / $100 USD Corp (+ online convenience fee)',
    annualSummary: '$60 USD minimum annual report license tax (based on Wyoming-located assets)',
    url: 'https://sos.wyo.gov/Business/StartABusiness.aspx',
    taxNote: 'No state corporate income tax, but operating in another state still requires foreign qualification & taxes there.',
    coverage: 'Verified Core',
  },
  FL: {
    feeSummary: '$125 USD Florida LLC / $70 USD Profit Corp (Sunbiz)',
    annualSummary: '$138.75 USD LLC Annual Report / $150 USD Corp Annual Report (due May 1)',
    url: 'https://dos.fl.gov/sunbiz/',
    taxNote: 'Florida Sales Tax (DR-1), Reemployment Tax, and state corporate income tax (for C-corps).',
    coverage: 'Verified Core',
  },
  CA: {
    feeSummary: '$70 USD LLC Articles of Organization / $100 USD Corp (CalFile / BizFile)',
    annualSummary: '$800 USD/yr California Franchise Tax minimum applies to LLCs and Corporations; Statement of Information ($20–$25)',
    url: 'https://www.sos.ca.gov/business-programs',
    taxNote: 'California Franchise Tax Board $800 minimum annual tax + CDTFA Seller Permit if selling tangible goods.',
    coverage: 'Verified Core',
  },
  TX: {
    feeSummary: '$300 USD Certificate of Formation (SOSDirect / SOSUpload)',
    annualSummary: 'Texas Comptroller Public Information Report & Franchise Tax (verify current no-tax-due threshold)',
    url: 'https://www.sos.state.tx.us/corp/',
    taxNote: 'Texas Comptroller Franchise Tax & Sales Tax permit where applicable.',
    coverage: 'Verified Core',
  },
  NY: {
    feeSummary: '$200 USD LLC Articles of Organization + mandatory County newspaper publication requirement ($50 filing + publication cost)',
    annualSummary: '$9 USD Biennial Statement + NY LLC Filing Fee based on NY-source gross income',
    url: 'https://dos.ny.gov/corporations',
    taxNote: 'Notice NY LLC Publication Requirement within 120 days of formation.',
    coverage: 'Assisted Official Handoff',
  },
  NV: {
    feeSummary: '$75 USD Articles + $150 Initial List + $200/$500 State Business License',
    annualSummary: '$150 Annual List + $200 LLC / $500 Corp State Business License renewal',
    url: 'https://www.nvsos.gov/',
    taxNote: 'Commerce Tax if Nevada gross revenue exceeds $4M.',
    coverage: 'Assisted Official Handoff',
  },
};

const ALL_US_STATES: [string, string, string][] = [
  ['AL', 'Alabama', 'https://www.sos.alabama.gov/business-entities'],
  ['AK', 'Alaska', 'https://www.commerce.alaska.gov/web/cbpl/Corporations.aspx'],
  ['AZ', 'Arizona', 'https://azcc.gov/corporations'],
  ['AR', 'Arkansas', 'https://www.sos.arkansas.gov/business-commercial-services-bcs'],
  ['CA', 'California', 'https://www.sos.ca.gov/business-programs'],
  ['CO', 'Colorado', 'https://www.sos.state.co.us/pubs/business/businessHome.html'],
  ['CT', 'Connecticut', 'https://portal.ct.gov/sots'],
  ['DE', 'Delaware', 'https://corp.delaware.gov/howtoform/'],
  ['FL', 'Florida', 'https://dos.fl.gov/sunbiz/'],
  ['GA', 'Georgia', 'https://sos.ga.gov/corporations-division'],
  ['HI', 'Hawaii', 'https://cca.hawaii.gov/breg/'],
  ['ID', 'Idaho', 'https://sos.idaho.gov/business-services/'],
  ['IL', 'Illinois', 'https://www.ilsos.gov/departments/business_services/home.html'],
  ['IN', 'Indiana', 'https://inbiz.in.gov/'],
  ['IA', 'Iowa', 'https://sos.iowa.gov/business/Pages/default.aspx'],
  ['KS', 'Kansas', 'https://sos.ks.gov/businesses/businesses.html'],
  ['KY', 'Kentucky', 'https://www.sos.ky.gov/bus/business-filings/Pages/default.aspx'],
  ['LA', 'Louisiana', 'https://www.sos.la.gov/BusinessServices/Pages/default.aspx'],
  ['ME', 'Maine', 'https://www.maine.gov/sos/cec/corp/'],
  ['MD', 'Maryland', 'https://egov.maryland.gov/businessexpress'],
  ['MA', 'Massachusetts', 'https://www.sec.state.ma.us/divisions/corporations/corporations.htm'],
  ['MI', 'Michigan', 'https://www.michigan.gov/lara/bureau-list/cscl'],
  ['MN', 'Minnesota', 'https://www.sos.state.mn.us/business-liens/'],
  ['MS', 'Mississippi', 'https://www.sos.ms.gov/business-services'],
  ['MO', 'Missouri', 'https://www.sos.mo.gov/business'],
  ['MT', 'Montana', 'https://sosmt.gov/business/'],
  ['NE', 'Nebraska', 'https://sos.nebraska.gov/business-services/business-services'],
  ['NV', 'Nevada', 'https://www.nvsos.gov/'],
  ['NH', 'New Hampshire', 'https://www.sos.nh.gov/corporation-division'],
  ['NJ', 'New Jersey', 'https://www.njportal.com/dor/businessformation/'],
  ['NM', 'New Mexico', 'https://www.sos.nm.gov/business-services/'],
  ['NY', 'New York', 'https://dos.ny.gov/corporations'],
  ['NC', 'North Carolina', 'https://www.sosnc.gov/divisions/business_registration'],
  ['ND', 'North Dakota', 'https://sos.nd.gov/business'],
  ['OH', 'Ohio', 'https://www.ohiosos.gov/businesses/'],
  ['OK', 'Oklahoma', 'https://www.sos.ok.gov/business/default.aspx'],
  ['OR', 'Oregon', 'https://sos.oregon.gov/business/Pages/default.aspx'],
  ['PA', 'Pennsylvania', 'https://www.dos.pa.gov/BusinessCharities/Business/Pages/default.aspx'],
  ['RI', 'Rhode Island', 'https://www.sos.ri.gov/divisions/business-services'],
  ['SC', 'South Carolina', 'https://sos.sc.gov/business-filings'],
  ['SD', 'South Dakota', 'https://sdsos.gov/business-services/default.aspx'],
  ['TN', 'Tennessee', 'https://sos.tn.gov/business-services'],
  ['TX', 'Texas', 'https://www.sos.state.tx.us/corp/'],
  ['UT', 'Utah', 'https://corporations.utah.gov/'],
  ['VT', 'Vermont', 'https://sos.vermont.gov/corporations/'],
  ['VA', 'Virginia', 'https://www.scc.virginia.gov/pages/Businesses'],
  ['WA', 'Washington', 'https://www.sos.wa.gov/corporations-charities'],
  ['WV', 'West Virginia', 'https://sos.wv.gov/business/Pages/default.aspx'],
  ['WI', 'Wisconsin', 'https://www.wdfi.org/corporations/'],
  ['WY', 'Wyoming', 'https://sos.wyo.gov/'],
  ['DC', 'Washington, D.C.', 'https://dlcp.dc.gov/service/corporate-registration-services'],
];

export const US_JURISDICTIONS: JurisdictionRule[] = ALL_US_STATES.map(([code, name, url]) => {
  const priority = US_PRIORITY_STATES[code];
  return {
    id: `us-${code.toLowerCase()}`,
    country: 'US',
    name: code === 'DC' ? 'Washington, D.C.' : `${name} (US)`,
    regionCode: code,
    coverageStatus: priority?.coverage ?? 'Assisted Official Handoff',
    supportedStructures: ['Single-Member LLC', 'Multi-Member LLC', 'Corporation', 'Limited Partnership', 'Nonprofit Corporation'],
    officialPortalName: code === 'DC' ? 'DC Department of Licensing and Consumer Protection' : `${name} Secretary of State / Business Registry`,
    officialPortalUrl: priority?.url ?? url,
    registryGuideUrl: 'https://www.sba.gov/business-guide/launch-your-business/register-your-business',
    executionMode: 'MODE_C_ASSISTED_OFFICIAL_FILING',
    filingFeeSummary: priority?.feeSummary ?? `Verify current ${name} SOS LLC/Corporation filing fee on official state portal`,
    annualMaintenanceSummary: priority?.annualSummary ?? `${name} periodic/annual report & registered agent renewal`,
    residencyRequirements: 'US states generally do not require entity owners or directors to be US residents, though an in-state physical Registered Agent is required.',
    registeredAgentRequired: true,
    nameSearchRules: `Must be distinguishable on ${name} Secretary of State entity records; DBA / Assumed Name required if operating under a trade name.`,
    taxRegistrations: [
      'Federal EIN (IRS — free direct application)',
      priority?.taxNote ?? `${name} state tax / sales & use tax / employer withholding`,
    ],
    annualReportCadence: `Calculated strictly per ${name} statutory schedule (do not apply another state's deadlines).`,
    beneficialOwnershipNotes: 'Verify current FinCEN BOI reporting applicability and active exemptions at https://www.fincen.gov/boi (requirements vary by domestic vs foreign status and regulatory updates).',
    foreignQualificationNotes: 'If forming outside the state where you have physical operations, employees, or nexus, you will typically need Foreign Qualification plus a Registered Agent in both states.',
    lastVerified: '2026-12-01',
  };
});

export const ALL_JURISDICTIONS: JurisdictionRule[] = [
  ...CANADIAN_JURISDICTIONS,
  ...US_JURISDICTIONS,
];

export function getJurisdictionById(id: string): JurisdictionRule | undefined {
  return ALL_JURISDICTIONS.find((j) => j.id === id);
}

export const BUSINESS_STRUCTURES: BusinessStructureOption[] = [
  {
    id: 'ca-sole-prop',
    country: 'CA',
    name: 'Sole Proprietorship',
    legalClassification: 'Unincorporated individual business',
    taxTreatment: 'Personal income tax (T1 + T2125); business profits/losses flow directly to owner.',
    liabilityProtection: 'None — owner is personally liable for all business debts and legal claims.',
    formationCostRange: '$0 – $80 CAD provincial business name registration',
    annualCostRange: 'Low (periodic name renewal)',
    residencyNotes: 'Typically requires Canadian residency / SIN for CRA business registration.',
    investmentSuitability: 'Not suitable for equity investors or co-founders.',
    complexity: 'Low',
    officialSourceUrl: 'https://www.canada.ca/en/services/business/start/register-with-gov.html',
    notes: 'Simplest way to test a low-risk local service; lacks corporate liability shield.',
  },
  {
    id: 'ca-fed-corp',
    country: 'CA',
    name: 'Federal Corporation (CBCA)',
    legalClassification: 'Separate legal corporate entity under Canada Business Corporations Act',
    taxTreatment: 'Corporate T2 return; eligible for Small Business Deduction if a CCPC.',
    liabilityProtection: 'Limited liability for shareholders (subject to director statutory liabilities & personal guarantees).',
    formationCostRange: '$200 CAD Corporations Canada + optional NUANS (~$14–$50 CAD)',
    annualCostRange: '$12 CAD federal annual return + extra-provincial renewals + T2 accounting',
    residencyNotes: 'At least 25% of directors must be resident Canadians (or 1 if <4 directors).',
    investmentSuitability: 'High — standard for Canadian venture/equity fundraising and national name protection.',
    complexity: 'Moderate',
    officialSourceUrl: 'https://ised-isde.canada.ca/site/corporations-canada/en',
    notes: 'Still requires extra-provincial registration in provinces where business operates.',
  },
  {
    id: 'ca-prov-corp',
    country: 'CA',
    name: 'Provincial / Territorial Corporation',
    legalClassification: 'Separate legal corporate entity incorporated under provincial statute (e.g. ABCA, OBCA, BCBCA)',
    taxTreatment: 'Corporate T2 return + applicable provincial corporate tax return.',
    liabilityProtection: 'Limited liability for shareholders.',
    formationCostRange: '$275 – $350 CAD + registry agent/NUANS fees',
    annualCostRange: '$45 – $150 CAD annual registry return + corporate tax accounting',
    residencyNotes: 'Alberta, BC, Ontario, and Quebec do not require resident Canadian directors (verify target province).',
    investmentSuitability: 'High — widely used by startups operating primarily in one province or with non-resident directors.',
    complexity: 'Moderate',
    officialSourceUrl: 'https://www.alberta.ca/incorporate-alberta-corporation',
    notes: 'Ideal when operating primarily in a single province or when director residency rules under CBCA cannot be met.',
  },
  {
    id: 'us-llc',
    country: 'US',
    name: 'Limited Liability Company (LLC — Single or Multi-Member)',
    legalClassification: 'State-law unincorporated statutory entity (distinct from federal tax election)',
    taxTreatment: 'Default pass-through (disregarded entity if 1 member; partnership if 2+). May separately elect C-Corp (Form 8832) or S-Corp (Form 2553 ONLY if strict IRS citizenship/shareholder rules are met).',
    liabilityProtection: 'Limited liability shield for members when corporate formalities & separate banking are maintained.',
    formationCostRange: '$70 – $300 USD state filing + Registered Agent ($50–$300/yr)',
    annualCostRange: '$0 – $800+ USD depending on state (e.g., WY $60 vs DE $300 vs CA $800 minimum)',
    residencyNotes: 'Foreign founders may own a US LLC, but cannot elect S-Corporation tax status; foreign-owned single-member LLCs face IRS Form 5472 reporting.',
    investmentSuitability: 'Moderate — flexible for bootstrapped/cash-flow businesses; VC funds typically prefer Delaware C-Corps.',
    complexity: 'Moderate',
    officialSourceUrl: 'https://www.sba.gov/business-guide/launch-your-business/choose-business-structure',
    notes: 'Separate state-law formation from federal IRS tax classification.',
  },
  {
    id: 'us-corp',
    country: 'US',
    name: 'US Corporation (C-Corp Default)',
    legalClassification: 'State-law corporation (Articles/Certificate of Incorporation)',
    taxTreatment: 'Default C-Corporation (Form 1120, entity-level tax). Eligible domestic-only corporations with <=100 qualifying US individual shareholders may separately file Form 2553 for S-Corp election — S-Corp is NOT universally available.',
    liabilityProtection: 'Strong limited liability shield for shareholders with formal board/officer governance.',
    formationCostRange: '$100 – $300 USD state filing + Registered Agent',
    annualCostRange: 'State annual report / franchise tax + Form 1120 tax preparation',
    residencyNotes: 'Non-US founders can own C-Corps, but cannot be S-Corp shareholders.',
    investmentSuitability: 'Highest — preferred by US institutional investors and equity incentive plans.',
    complexity: 'High',
    officialSourceUrl: 'https://www.irs.gov/businesses/small-businesses-self-employed/forming-a-corporation',
    notes: 'Requires bylaws, stock ledger, board resolutions, and strict separation of corporate funds.',
  },
];

export const OFFICIAL_GOVERNMENT_SOURCES = [
  { country: 'CA', department: 'Innovation, Science and Economic Development Canada', title: 'Starting a business', url: 'https://www.canada.ca/en/services/business/start.html' },
  { country: 'CA', department: 'Corporations Canada', title: 'Federal incorporation guide', url: 'https://ised-isde.canada.ca/site/corporations-canada/en' },
  { country: 'CA', department: 'Canada Revenue Agency (CRA)', title: 'Business Number & tax accounts', url: 'https://www.canada.ca/en/revenue-agency.html' },
  { country: 'CA', department: 'Government of Alberta', title: 'Incorporate an Alberta corporation', url: 'https://www.alberta.ca/incorporate-alberta-corporation' },
  { country: 'CA', department: 'BizPaL Canada', title: 'Permits and licences finder', url: 'https://ised-isde.canada.ca/site/bizpal/en' },
  { country: 'CA', department: 'CIPO', title: 'Canadian Intellectual Property Office', url: 'https://ised-isde.canada.ca/site/canadian-intellectual-property-office/en' },
  { country: 'US', department: 'U.S. Small Business Administration', title: 'SBA Business Guide', url: 'https://www.sba.gov/business-guide' },
  { country: 'US', department: 'Internal Revenue Service (IRS)', title: 'Get an Employer Identification Number (EIN — Free)', url: 'https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number' },
  { country: 'US', department: 'FinCEN', title: 'Beneficial Ownership Information (BOI)', url: 'https://www.fincen.gov/boi' },
  { country: 'US', department: 'USPTO', title: 'Trademarks & Patents', url: 'https://www.uspto.gov/' },
  { country: 'US', department: 'U.S. SEC', title: 'Securities regulation guidance', url: 'https://www.sec.gov/' },
  { country: 'US', department: 'Delaware Division of Corporations', title: 'How to form a new business entity', url: 'https://corp.delaware.gov/howtoform/' },
  { country: 'US', department: 'Wyoming Secretary of State', title: 'Business division portal', url: 'https://sos.wyo.gov/' },
];

export function evaluateRegulatoryRisk(activities: string[]): RegulatoryFlag[] {
  const normalized = activities
    .map((a) => a.toLowerCase())
    .filter((a) => !a.includes('no custody') && !a.includes('non-custodial'));
  const flags: RegulatoryFlag[] = [];

  const rules: {
    match: string[];
    activity: string;
    regulator: string;
    severity: 'High' | 'Elevated';
    requirement: string;
    sourceUrl: string;
    blocks: boolean;
  }[] = [
    {
      match: ['cryptocurrency custody', 'wallet custody', 'hold user funds', 'custodial'],
      activity: 'Cryptocurrency Custody',
      regulator: 'FINTRAC / CSA (CA) · FinCEN / State Banking Regulators (US)',
      severity: 'High',
      requirement: 'Incorporation alone does NOT authorize custodial services. Requires MSB/dealer registration, qualified custodian review, and legal sign-off.',
      sourceUrl: 'https://fintrac-canafe.canada.ca/msb-esm/intro-eng',
      blocks: true,
    },
    {
      match: ['money transmission', 'payment settlement', 'remittance', 'fiat transfer'],
      activity: 'Money Transmission / Payment Settlement',
      regulator: 'FINTRAC RPAA / Bank of Canada (CA) · FinCEN & State MTLs (US)',
      severity: 'High',
      requirement: 'Payment service providers and money transmitters require federal/state licensing before live settlement activation.',
      sourceUrl: 'https://www.fincen.gov/resources/statutes-regulations/guidance',
      blocks: true,
    },
    {
      match: ['exchange', 'swap', 'dex', 'trading platform', 'trading services'],
      activity: 'Crypto Exchange / Trading Services',
      regulator: 'Canadian Securities Administrators (CSA) · SEC / CFTC / FinCEN (US)',
      severity: 'High',
      requirement: 'Crypto asset trading platforms face securities and derivatives registration requirements.',
      sourceUrl: 'https://www.sec.gov/',
      blocks: true,
    },
    {
      match: ['lending', 'yield', 'securities', 'tokenized investment', 'investment management', 'fundraising token'],
      activity: 'Lending, Securities, or Tokenized Investment Products',
      regulator: 'CSA Provincial Securities Commissions (CA) · U.S. SEC (US)',
      severity: 'High',
      requirement: 'Offering investment returns, lending pools, or tokenized securities requires securities counsel and exemption/prospectus compliance.',
      sourceUrl: 'https://www.sec.gov/',
      blocks: true,
    },
    {
      match: ['financial advice'],
      activity: 'Financial or Investment Advice',
      regulator: 'CIRO / Provincial Regulators (CA) · SEC / State RIA (US)',
      severity: 'Elevated',
      requirement: 'Licensed advisor registration required prior to providing personalized financial advice.',
      sourceUrl: 'https://www.sba.gov/business-guide',
      blocks: true,
    },
  ];

  for (const rule of rules) {
    if (normalized.some((act) => rule.match.some((kw) => act.includes(kw)))) {
      flags.push({
        activity: rule.activity,
        regulator: rule.regulator,
        severity: rule.severity,
        requirement: rule.requirement,
        sourceUrl: rule.sourceUrl,
        blocksLiveActivation: rule.blocks,
      });
    }
  }

  return flags;
}

export function evaluateCrossBorder(intake: Pick<IntakeProfile, 'residenceCountry' | 'incorporationCountry' | 'incorporationJurisdictionId' | 'crossBorderOperations' | 'cryptoActivities'>): CrossBorderAssessment {
  const isCrossBorder =
    intake.crossBorderOperations ||
    (intake.residenceCountry !== 'OTHER' && intake.residenceCountry !== intake.incorporationCountry) ||
    intake.residenceCountry === 'OTHER';

  if (!isCrossBorder) {
    return {
      applicable: false,
      scenario: 'Domestic formation within country of residence',
      flags: [],
      form5472Required: false,
      immigrationDisclosure: 'Domestic formation in country of residence.',
      requiresProfessionalReview: false,
    };
  }

  const flags: string[] = [];
  let form5472Required = false;
  let scenario = 'Cross-border operations';

  if (intake.residenceCountry === 'CA' && intake.incorporationCountry === 'US') {
    scenario = 'Canadian Resident Establishing a U.S. Company';
    form5472Required = true;
    flags.push('Foreign-owned U.S. single-member LLCs (disregarded entities) and 25%+ foreign-owned U.S. corporations are generally required to file IRS Form 5472 + pro-forma Form 1120 annually (severe non-filing penalties apply).');
    flags.push('Canadian tax residency & Controlled Foreign Affiliate (CFA / FAPI) rules must be reviewed by a cross-border CPA.');
    flags.push('S-Corporation tax election is NOT available to non-resident alien shareholders.');
    flags.push('U.S. LLCs can trigger hybrid entity double-taxation mismatches under the Canada–U.S. Tax Treaty unless structured carefully.');
  } else if (intake.residenceCountry === 'US' && intake.incorporationCountry === 'CA') {
    scenario = 'U.S. Resident Establishing a Canadian Company';
    flags.push('Verify provincial director residency rules (e.g., Alberta/BC/Ontario allow non-resident directors, whereas CBCA Federal requires 25% resident Canadian directors).');
    flags.push('U.S. persons owning >=10% of a non-U.S. corporation generally face IRS Form 5471 reporting & GILTI/Subpart F considerations.');
    flags.push('Canadian corporate withholding tax on dividends/payments to U.S. owners subject to Canada–U.S. Tax Treaty rates.');
  } else {
    scenario = 'International / Multi-Jurisdiction Founder';
    form5472Required = intake.incorporationCountry === 'US';
    flags.push('Non-resident ownership requires local Registered Agent (US) or verified director residency compliance (CA Federal).');
    flags.push('Opening a corporate bank account without physical presence or local tax IDs requires specialized fintech/banking verification.');
  }

  flags.push('Permanent Establishment & Sales Tax Nexus: Operating or employing staff across borders may trigger foreign qualification and multi-jurisdiction sales tax obligations.');

  return {
    applicable: true,
    scenario,
    flags,
    form5472Required,
    immigrationDisclosure: 'IMPORTANT: Forming or owning a company in Canada or the United States does NOT grant immigration status, a visa, residency, or legal authorization to work in that country.',
    requiresProfessionalReview: true,
  };
}
