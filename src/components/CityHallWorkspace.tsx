import { useMemo, useState } from 'react';
import { ExternalLink, FileText, ShieldAlert, CheckCircle2, Search, Send, Download } from 'lucide-react';
import {
  ALL_JURISDICTIONS,
  BUSINESS_STRUCTURES,
  OFFICIAL_GOVERNMENT_SOURCES,
  evaluateCrossBorder,
  evaluateRegulatoryRisk,
  getJurisdictionById,
} from '../domain/jurisdictions';
import {
  generateComplianceCalendar,
  generateJurisdictionDocuments,
  transitionTaskStatus,
} from '../domain/businessLogic';
import type {
  ComplianceTask,
  IncorporationApplication,
  IntakeProfile,
  TaskStatus,
} from '../domain/types';

interface CityHallWorkspaceProps {
  intake: IntakeProfile;
  onUpdateIntake: (next: IntakeProfile) => void;
  incorporationApps: IncorporationApplication[];
  onSaveIncorporationApp: (app: IncorporationApplication) => void;
  complianceTasks: ComplianceTask[];
  onSetComplianceTasks: (tasks: ComplianceTask[]) => void;
}

const CRYPTO_ACTIVITY_OPTIONS = [
  'Software / Analytics Only (No Custody)',
  'Cryptocurrency Custody',
  'Money Transmission / Payment Settlement',
  'Crypto Exchange / Trading Services',
  'Lending / Yield / Tokenized Investment',
  'Financial Advice',
];

export default function CityHallWorkspace({
  intake,
  onUpdateIntake,
  incorporationApps,
  onSaveIncorporationApp,
  complianceTasks,
  onSetComplianceTasks,
}: CityHallWorkspaceProps) {
  const [tab, setTab] = useState<'intake' | 'jurisdictions' | 'structures' | 'documents' | 'compliance' | 'officer'>('intake');
  const [countryFilter, setCountryFilter] = useState<'ALL' | 'CA' | 'US'>('ALL');
  const [jurSearch, setJurSearch] = useState('');
  const [selectedJurId, setSelectedJurId] = useState(intake.incorporationJurisdictionId || 'ca-federal');

  // Formation form state
  const [registeredOffice, setRegisteredOffice] = useState('10045 102 Ave NW, Edmonton, AB (Sample Address — Replace Before Filing)');
  const [directorsInput, setDirectorsInput] = useState('Founder One');
  const [shareStructure, setShareStructure] = useState('Unlimited Class A Common Voting Shares without par value');
  const [numberedOption, setNumberedOption] = useState(false);
  const [authorizedConfirm, setAuthorizedConfirm] = useState(false);

  // AI Officer chat state
  const [officerQuery, setOfficerQuery] = useState('');
  const [officerLoading, setOfficerLoading] = useState(false);
  const [officerReply, setOfficerReply] = useState<{
    reply: string;
    sources: { title: string; url: string }[];
  } | null>(null);
  const [officerError, setOfficerError] = useState('');

  const selectedJur = useMemo(() => getJurisdictionById(selectedJurId), [selectedJurId]);
  const crossBorder = useMemo(() => evaluateCrossBorder(intake), [intake]);
  const regFlags = useMemo(() => evaluateRegulatoryRisk(intake.cryptoActivities), [intake.cryptoActivities]);

  const filteredJurisdictions = useMemo(() => {
    return ALL_JURISDICTIONS.filter((j) => {
      if (countryFilter !== 'ALL' && j.country !== countryFilter) return false;
      if (!jurSearch.trim()) return true;
      const q = jurSearch.toLowerCase();
      return j.name.toLowerCase().includes(q) || j.regionCode.toLowerCase().includes(q);
    });
  }, [countryFilter, jurSearch]);

  const activeApp = incorporationApps[0];

  const handlePreparePackage = () => {
    const jur = getJurisdictionById(selectedJurId) ?? ALL_JURISDICTIONS[0];
    const structureId = jur.country === 'CA' ? 'ca-fed-corp' : 'us-llc';
    const directors = directorsInput.split(',').map((s) => s.trim()).filter(Boolean);
    const docs = generateJurisdictionDocuments(
      {
        proposedName: intake.proposedName || 'Genesis Venture Corp.',
        numberedOption,
        jurisdictionId: jur.id,
        structureId,
        registeredOfficeAddress: registeredOffice,
        directors,
        incorporators: directors,
        shareholders: directors.map((d) => `${d} (100%)`),
        shareStructure,
      },
      intake,
    );

    const newApp: IncorporationApplication = {
      id: activeApp?.id ?? `inc-${Date.now()}`,
      businessId: 'biz-primary',
      jurisdictionId: jur.id,
      structureId,
      proposedName: intake.proposedName || 'Genesis Venture Corp.',
      numberedOption,
      registeredOfficeAddress: registeredOffice,
      directors,
      incorporators: directors,
      shareholders: directors,
      shareStructure,
      executionMode: jur.executionMode,
      taskStatus: 'User approval required',
      governmentFeeEstimate: jur.filingFeeSummary,
      vcaServiceFee: '$0 CAD (Assisted Official Filing Handoff)',
      userAuthorizedSubmission: false,
      documents: docs,
      auditLog: [
        ...(activeApp?.auditLog ?? []),
        {
          timestamp: new Date().toISOString(),
          action: `Prepared ${jur.name} draft incorporation package (${docs.length} documents)`,
          actor: 'Founder + Document Generation Centre',
        },
      ],
      updatedAt: new Date().toISOString(),
    };

    onSaveIncorporationApp(newApp);
    const cal = generateComplianceCalendar('biz-primary', jur.id, new Date().toISOString());
    onSetComplianceTasks(cal);
    setTab('documents');
  };

  const handleAuthorizeHandoff = () => {
    if (!activeApp || !authorizedConfirm) return;
    const transition = transitionTaskStatus(activeApp.taskStatus, 'Ready for submission', {
      userApproved: true,
    });
    if (!transition.allowed) return;
    onSaveIncorporationApp({
      ...activeApp,
      taskStatus: transition.status,
      userAuthorizedSubmission: true,
      auditLog: [
        ...activeApp.auditLog,
        {
          timestamp: new Date().toISOString(),
          action: 'Founder reviewed fees/documents and authorized Mode C/D Official Portal Handoff',
          actor: 'Founder',
        },
      ],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleExportPackageJson = () => {
    if (!activeApp) return;
    const blob = new Blob([JSON.stringify(activeApp, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeApp.proposedName.replace(/[^a-z0-9]+/gi, '_')}_formation_package.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAskOfficer = async () => {
    if (!officerQuery.trim()) return;
    setOfficerLoading(true);
    setOfficerError('');
    try {
      const res = await fetch('/api/ai/officer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: officerQuery,
          jurisdictionId: selectedJurId,
          contextSummary: `Proposed business: ${intake.proposedName || 'Unnamed'}; Activities: ${intake.businessActivities}; Residence: ${intake.residenceCountry}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Officer inquiry failed.');
      setOfficerReply({ reply: data.reply, sources: data.sources || [] });
    } catch (err) {
      setOfficerError(err instanceof Error ? err.message : 'Unable to reach AI Formation Officer.');
    } finally {
      setOfficerLoading(false);
    }
  };

  const toggleCryptoActivity = (opt: string) => {
    const exists = intake.cryptoActivities.includes(opt);
    const next = exists
      ? intake.cryptoActivities.filter((c) => c !== opt)
      : [...intake.cryptoActivities, opt];
    onUpdateIntake({ ...intake, cryptoActivities: next, updatedAt: new Date().toISOString() });
  };

  const updateComplianceStatus = (taskId: string, nextStatus: TaskStatus) => {
    onSetComplianceTasks(
      complianceTasks.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)),
    );
  };

  return (
    <div className="space-y-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Genesis City Hall — International Business Registry
          </h2>
          <p className="text-xs text-slate-400">
            Canada (14 Jurisdictions) & United States (50 States + D.C.) · Authoritative Government Sources
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[#070b14] p-1 rounded-lg border border-slate-800">
          {[
            ['intake', '1. Intake Wizard'],
            ['jurisdictions', '2. Jurisdictions (65)'],
            ['structures', '3. Structures & Risk'],
            ['documents', '4. Documents & Filing'],
            ['compliance', '5. Compliance Calendar'],
            ['officer', '6. AI Formation Officer'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id as typeof tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Regulatory & Cross-Border Persistent Banner when triggered */}
      {(regFlags.length > 0 || crossBorder.applicable) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {regFlags.length > 0 && (
            <div className="border border-red-500/40 bg-red-950/30 p-3.5 rounded-lg text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-red-300">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                Regulatory Risk Gate: {regFlags.length} Activity Flag(s)
              </div>
              <p className="text-slate-300">
                {regFlags[0].activity} ({regFlags[0].regulator}): {regFlags[0].requirement}
              </p>
            </div>
          )}
          {crossBorder.applicable && (
            <div className="border border-amber-500/40 bg-amber-950/25 p-3.5 rounded-lg text-xs space-y-1.5">
              <div className="font-semibold text-amber-300">
                Cross-Border Flag: {crossBorder.scenario}
              </div>
              <p className="text-slate-300">{crossBorder.immigrationDisclosure}</p>
            </div>
          )}
        </div>
      )}

      {tab === 'intake' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4 border border-slate-800 bg-[#0d1424] p-4 rounded-xl">
            <h3 className="font-display text-sm font-semibold text-sky-300">
              Entrepreneur Formation Profile
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300">Country of Residence</span>
                <select
                  value={intake.residenceCountry}
                  onChange={(e) =>
                    onUpdateIntake({
                      ...intake,
                      residenceCountry: e.target.value as IntakeProfile['residenceCountry'],
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                >
                  <option value="CA">Canada</option>
                  <option value="US">United States</option>
                  <option value="OTHER">International / Other</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300">Intended Incorporation Country</span>
                <select
                  value={intake.incorporationCountry}
                  onChange={(e) => {
                    const c = e.target.value as 'CA' | 'US';
                    const defaultJur = c === 'CA' ? 'ca-federal' : 'us-de';
                    setSelectedJurId(defaultJur);
                    onUpdateIntake({
                      ...intake,
                      incorporationCountry: c,
                      incorporationJurisdictionId: defaultJur,
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                >
                  <option value="CA">Canada</option>
                  <option value="US">United States</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-300">Target Jurisdiction</span>
                <select
                  value={selectedJurId}
                  onChange={(e) => {
                    setSelectedJurId(e.target.value);
                    onUpdateIntake({
                      ...intake,
                      incorporationJurisdictionId: e.target.value,
                      updatedAt: new Date().toISOString(),
                    });
                  }}
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                >
                  {ALL_JURISDICTIONS.filter((j) => j.country === intake.incorporationCountry).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name} — [{j.coverageStatus}]
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-300">Proposed Legal Business Name</span>
                <input
                  type="text"
                  value={intake.proposedName}
                  onChange={(e) =>
                    onUpdateIntake({ ...intake, proposedName: e.target.value, updatedAt: new Date().toISOString() })
                  }
                  placeholder="e.g., Aurora Oracle Systems Inc."
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                />
              </label>

              <label className="block space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-300">Business Activities & Flare Contribution</span>
                <textarea
                  rows={2}
                  value={intake.businessActivities}
                  onChange={(e) =>
                    onUpdateIntake({ ...intake, businessActivities: e.target.value, updatedAt: new Date().toISOString() })
                  }
                  placeholder="Describe your product/service, customers, and Flare integration..."
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300">Startup Budget (CAD)</span>
                <input
                  type="number"
                  value={intake.startupBudgetCad}
                  onChange={(e) =>
                    onUpdateIntake({
                      ...intake,
                      startupBudgetCad: Number(e.target.value) || 0,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100 tabular-nums"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-300">Operating Model</span>
                <select
                  value={intake.operationModel}
                  onChange={(e) =>
                    onUpdateIntake({
                      ...intake,
                      operationModel: e.target.value as IntakeProfile['operationModel'],
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                >
                  <option value="Online">Online / SaaS / API</option>
                  <option value="Physical">Physical Location</option>
                  <option value="Hybrid">Hybrid</option>
                </select>
              </label>
            </div>
          </div>

          <div className="space-y-4 border border-slate-800 bg-[#0d1424] p-4 rounded-xl">
            <h3 className="font-display text-sm font-semibold text-sky-300">
              Regulated Activity & Cross-Border Screening
            </h3>
            <p className="text-xs text-slate-400">
              Select all intended financial or blockchain activities. Sensitive identifiers (SIN/SSN/passports) are NOT collected here.
            </p>
            <div className="space-y-2">
              {CRYPTO_ACTIVITY_OPTIONS.map((opt) => {
                const checked = intake.cryptoActivities.includes(opt);
                return (
                  <label
                    key={opt}
                    className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer p-2 rounded-lg border border-slate-800 bg-[#070b14]"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCryptoActivity(opt)}
                      className="accent-blue-500"
                    />
                    <span>{opt}</span>
                  </label>
                );
              })}
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-200 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={intake.crossBorderOperations}
                onChange={(e) =>
                  onUpdateIntake({
                    ...intake,
                    crossBorderOperations: e.target.checked,
                    updatedAt: new Date().toISOString(),
                  })
                }
                className="accent-blue-500"
              />
              <span>Company will operate, sell, or hire across Canada/U.S. borders</span>
            </label>

            <div className="pt-2 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handlePreparePackage}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
              >
                Generate Jurisdiction Document Package
              </button>
              <button
                type="button"
                onClick={() => setTab('structures')}
                className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200 transition-colors"
              >
                Compare Legal Structures
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'jurisdictions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['ALL', 'CA', 'US'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCountryFilter(c)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border ${
                    countryFilter === c
                      ? 'border-sky-400 bg-blue-600/20 text-white'
                      : 'border-slate-700 text-slate-300'
                  }`}
                >
                  {c === 'ALL' ? 'All (65)' : c === 'CA' ? 'Canada (14)' : 'United States (51)'}
                </button>
              ))}
            </div>
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={jurSearch}
                onChange={(e) => setJurSearch(e.target.value)}
                placeholder="Search state or province..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#070b14] border border-slate-700 rounded-lg text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-1 max-h-[380px] overflow-y-auto space-y-1.5 pr-1">
              {filteredJurisdictions.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  onClick={() => setSelectedJurId(j.id)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    selectedJurId === j.id
                      ? 'border-sky-400 bg-blue-950/40 text-white'
                      : 'border-slate-800 bg-[#0d1424] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  <div className="font-semibold flex items-center justify-between">
                    <span>{j.name}</span>
                    <span className="text-[11px] text-slate-400 font-mono-tabular">{j.regionCode}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {j.coverageStatus} · {j.executionMode.replace('MODE_', 'Mode ').replace(/_/g, ' ')}
                  </div>
                </button>
              ))}
            </div>

            {selectedJur && (
              <div className="lg:col-span-2 border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3 text-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">{selectedJur.name}</h3>
                    <div className="text-slate-400">
                      Coverage: {selectedJur.coverageStatus} · Verified: {selectedJur.lastVerified}
                    </div>
                  </div>
                  <a
                    href={selectedJur.officialPortalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                  >
                    Official Registry Portal <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">Filing Fees</div>
                    <p className="text-slate-200">{selectedJur.filingFeeSummary}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">Annual Maintenance</div>
                    <p className="text-slate-200">{selectedJur.annualMaintenanceSummary}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">Residency & Registered Agent</div>
                    <p className="text-slate-200">{selectedJur.residencyRequirements}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">Name Search / NUANS</div>
                    <p className="text-slate-200">{selectedJur.nameSearchRules}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">Beneficial Ownership</div>
                    <p className="text-slate-200">{selectedJur.beneficialOwnershipNotes}</p>
                  </div>
                  <div>
                    <div className="text-slate-400 font-semibold mb-1">Foreign Qualification</div>
                    <p className="text-slate-200">{selectedJur.foreignQualificationNotes}</p>
                  </div>
                </div>

                <div className="pt-2 flex flex-wrap gap-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateIntake({
                        ...intake,
                        incorporationCountry: selectedJur.country,
                        incorporationJurisdictionId: selectedJur.id,
                        updatedAt: new Date().toISOString(),
                      });
                      handlePreparePackage();
                    }}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                  >
                    Select {selectedJur.regionCode} & Prepare Draft Documents
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'structures' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {BUSINESS_STRUCTURES.map((s) => (
              <div key={s.id} className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-bold text-white">{s.name}</h4>
                  <a
                    href={s.officialSourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-400 hover:underline inline-flex items-center gap-1"
                  >
                    Official Guide <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-slate-400">{s.country === 'CA' ? 'Canada' : 'United States'} · {s.legalClassification}</div>
                <p className="text-slate-200"><strong className="text-slate-300">Liability:</strong> {s.liabilityProtection}</p>
                <p className="text-slate-200"><strong className="text-slate-300">Taxation:</strong> {s.taxTreatment}</p>
                <p className="text-slate-300"><strong className="text-slate-400">Costs:</strong> {s.formationCostRange} · Annual: {s.annualCostRange}</p>
              </div>
            ))}
          </div>

          {crossBorder.applicable && (
            <div className="border border-amber-500/40 bg-[#0d1424] p-4 rounded-xl space-y-2 text-xs">
              <h4 className="font-display text-sm font-bold text-amber-300">
                Cross-Border Entrepreneur Assessment — {crossBorder.scenario}
              </h4>
              <ul className="list-disc pl-5 space-y-1 text-slate-200">
                {crossBorder.flags.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <p className="text-amber-200 font-medium pt-1">{crossBorder.immigrationDisclosure}</p>
            </div>
          )}
        </div>
      )}

      {tab === 'documents' && (
        <div className="space-y-4">
          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold text-white">
              Corporate Information & Document Preparation
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="block space-y-1">
                <span className="text-slate-300">Registered Office Address</span>
                <input
                  type="text"
                  value={registeredOffice}
                  onChange={(e) => setRegisteredOffice(e.target.value)}
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Directors / Managers (comma-separated)</span>
                <input
                  type="text"
                  value={directorsInput}
                  onChange={(e) => setDirectorsInput(e.target.value)}
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-slate-300">Share / Membership Structure</span>
                <input
                  type="text"
                  value={shareStructure}
                  onChange={(e) => setShareStructure(e.target.value)}
                  className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={numberedOption}
                  onChange={(e) => setNumberedOption(e.target.checked)}
                  className="accent-blue-500"
                />
                <span>Use numbered corporation option where available (avoids NUANS fee)</span>
              </label>
              <button
                type="button"
                onClick={handlePreparePackage}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Regenerate Jurisdiction Drafts
              </button>
            </div>
          </div>

          {activeApp ? (
            <div className="space-y-4">
              <div className="border border-sky-500/30 bg-[#0d1424] p-4 rounded-xl space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-display text-sm font-bold text-white">
                      Pre-Submission Review · Status: {activeApp.taskStatus}
                    </div>
                    <div className="text-slate-400">
                      Jurisdiction: {activeApp.jurisdictionId} · Government Fee: {activeApp.governmentFeeEstimate} · VCA Fee: {activeApp.vcaServiceFee}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportPackageJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-sky-400 text-slate-200"
                  >
                    <Download className="w-3.5 h-3.5" /> Export JSON Package
                  </button>
                </div>

                {!activeApp.userAuthorizedSubmission ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                    <label className="flex items-center gap-2 text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={authorizedConfirm}
                        onChange={(e) => setAuthorizedConfirm(e.target.checked)}
                        className="accent-blue-500"
                      />
                      <span>
                        I confirm these drafts have been reviewed and authorize Assisted Official Filing Handoff (no automatic submission or false certificate).
                      </span>
                    </label>
                    <button
                      type="button"
                      disabled={!authorizedConfirm}
                      onClick={handleAuthorizeHandoff}
                      className="px-4 py-2 rounded-lg bg-blue-600 disabled:opacity-40 hover:bg-blue-500 text-white font-semibold"
                    >
                      Authorize Official Portal Handoff
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-emerald-300">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <CheckCircle2 className="w-4 h-4" /> Authorized for Official Portal Filing — Upload official registry receipt once filed externally to unlock Verified Passport.
                    </span>
                    {selectedJur && (
                      <a
                        href={selectedJur.officialPortalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                      >
                        Open {selectedJur.officialPortalName} <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                {activeApp.documents.map((d) => (
                  <div key={d.id} className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-display font-bold text-white inline-flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-sky-400" /> {d.title}
                      </span>
                      <span className="text-slate-400">
                        v{d.version} · {d.status}
                      </span>
                    </div>
                    <pre className="text-[11px] font-mono-tabular whitespace-pre-wrap bg-[#070b14] border border-slate-800 p-3 rounded-lg text-slate-200 max-h-56 overflow-y-auto">
                      {d.content}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="border border-slate-800 bg-[#0d1424] p-6 rounded-xl text-center text-xs text-slate-400">
              No incorporation package prepared yet. Click &ldquo;Regenerate Jurisdiction Drafts&rdquo; above to generate jurisdiction-specific drafts.
            </div>
          )}
        </div>
      )}

      {tab === 'compliance' && (
        <div className="space-y-4">
          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-white">
                Jurisdiction Compliance Calendar & Official Government Directory
              </h3>
              <button
                type="button"
                onClick={() =>
                  onSetComplianceTasks(
                    generateComplianceCalendar('biz-primary', selectedJurId, new Date().toISOString()),
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Refresh Schedule for {selectedJur?.regionCode ?? 'Selected'}
              </button>
            </div>
            {complianceTasks.length === 0 ? (
              <p className="text-slate-400">Prepare a formation package or click Refresh Schedule to generate jurisdiction-specific tax and annual return deadlines.</p>
            ) : (
              <div className="space-y-2">
                {complianceTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-800 bg-[#070b14]"
                  >
                    <div className="space-y-0.5 max-w-2xl">
                      <div className="font-semibold text-white">
                        {t.title} · <span className="font-mono-tabular text-sky-400">Due {t.dueDate}</span>
                      </div>
                      <div className="text-slate-400">{t.notes}</div>
                      <a
                        href={t.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        Official Source <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <select
                      value={t.status}
                      onChange={(e) => updateComplianceStatus(t.id, e.target.value as TaskStatus)}
                      className="bg-[#0d1424] border border-slate-700 rounded-lg px-2.5 py-1.5 text-slate-100"
                    >
                      <option value="Not started">Not started</option>
                      <option value="Research required">Research required</option>
                      <option value="User approval required">User approval required</option>
                      <option value="Submitted">Submitted</option>
                      <option value="Verification pending">Verification pending</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2 text-xs">
            <h4 className="font-display text-sm font-bold text-white">
              Authoritative Canada & U.S. Government Resources
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {OFFICIAL_GOVERNMENT_SOURCES.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between p-2.5 rounded-lg border border-slate-800 bg-[#070b14] hover:border-sky-400 transition-colors"
                >
                  <div>
                    <div className="font-semibold text-slate-200">{src.department}</div>
                    <div className="text-slate-400">{src.country} · {src.title}</div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'officer' && (
        <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-4 text-xs">
          <div>
            <h3 className="font-display text-sm font-bold text-white">
              AI Corporate Formation Officer (Grounded in Official Sources)
            </h3>
            <p className="text-slate-400 mt-0.5">
              Explains filings, calculates known government fees, and locates official portals. Does not impersonate a lawyer, CPA, or government official.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={officerQuery}
              onChange={(e) => setOfficerQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAskOfficer()}
              placeholder="e.g., Compare incorporating in Alberta vs Federal Canada for a SaaS startup"
              className="flex-1 bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
            />
            <button
              type="button"
              disabled={officerLoading}
              onClick={handleAskOfficer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
            >
              <Send className="w-3.5 h-3.5" /> {officerLoading ? 'Consulting...' : 'Ask Officer'}
            </button>
          </div>

          {officerError && (
            <div className="p-3 rounded-lg border border-red-500/40 bg-red-950/30 text-red-200">
              {officerError}
            </div>
          )}

          {officerReply && (
            <div className="space-y-3 p-4 rounded-lg border border-slate-800 bg-[#070b14]">
              <div className="whitespace-pre-wrap text-slate-200 leading-relaxed">{officerReply.reply}</div>
              {officerReply.sources.length > 0 && (
                <div className="pt-2 border-t border-slate-800 space-y-1">
                  <div className="text-slate-400 font-semibold">Grounded Sources:</div>
                  <div className="flex flex-wrap gap-2">
                    {officerReply.sources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                      >
                        {s.title} <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
