import { useState } from 'react';
import { ExternalLink, Sparkles, Plus, ArrowRight, CheckCircle2 } from 'lucide-react';
import { FLARE_OPPORTUNITIES, type FlareOpportunity } from '../domain/flareCatalog';
import type { BusinessIdea, BusinessProject, ValidationReport } from '../domain/types';

interface InnovationWorkspaceProps {
  ideas: BusinessIdea[];
  validationReports: ValidationReport[];
  projects: BusinessProject[];
  onSaveIdea: (idea: BusinessIdea) => void;
  onSaveValidationReport: (report: ValidationReport) => void;
  onPromoteToProject: (idea: BusinessIdea) => void;
}

export default function InnovationWorkspace({
  ideas,
  validationReports,
  projects,
  onSaveIdea,
  onSaveValidationReport,
  onPromoteToProject,
}: InnovationWorkspaceProps) {
  const [tab, setTab] = useState<'opportunities' | 'ideas' | 'validation'>('opportunities');
  const [title, setTitle] = useState('');
  const [problemStatement, setProblemStatement] = useState('');
  const [targetCustomer, setTargetCustomer] = useState('');
  const [proposedSolution, setProposedSolution] = useState('');
  const [selectedIdeaId, setSelectedIdeaId] = useState<string>(ideas[0]?.id ?? '');
  const [validating, setValidating] = useState(false);
  const [valError, setValError] = useState('');

  const handleAdoptOpportunity = (opp: FlareOpportunity) => {
    const newIdea: BusinessIdea = {
      id: `idea-${Date.now()}`,
      title: opp.title,
      problemStatement: opp.problemStatement,
      targetCustomer: opp.targetCustomer,
      proposedSolution: opp.recommendedMvp,
      flareProtocols: opp.relevantProtocols,
      opportunitySourceId: opp.id,
      status: 'Hypothesis',
      createdAt: new Date().toISOString(),
    };
    onSaveIdea(newIdea);
    setSelectedIdeaId(newIdea.id);
    setTab('ideas');
  };

  const handleCreateCustomIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return;
    const newIdea: BusinessIdea = {
      id: `idea-${Date.now()}`,
      title: title.trim(),
      problemStatement: problemStatement.trim() || 'Problem statement pending customer interviews.',
      targetCustomer: targetCustomer.trim() || 'Target customer segment pending validation.',
      proposedSolution: proposedSolution.trim() || 'MVP scope pending validation.',
      flareProtocols: ['FTSOv2', 'Standard EVM Contracts'],
      status: 'Hypothesis',
      createdAt: new Date().toISOString(),
    };
    onSaveIdea(newIdea);
    setSelectedIdeaId(newIdea.id);
    setTitle('');
    setProblemStatement('');
    setTargetCustomer('');
    setProposedSolution('');
  };

  const handleRunValidation = async (idea: BusinessIdea) => {
    setSelectedIdeaId(idea.id);
    setValidating(true);
    setValError('');
    setTab('validation');
    try {
      const res = await fetch('/api/ai/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: idea.title,
          problemStatement: idea.problemStatement,
          targetCustomer: idea.targetCustomer,
          proposedSolution: idea.proposedSolution,
          flareProtocols: idea.flareProtocols,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI Validation failed.');
      onSaveValidationReport({
        ...data,
        ideaId: idea.id,
      });
    } catch (err) {
      setValError(err instanceof Error ? err.message : 'Unable to complete validation.');
    } finally {
      setValidating(false);
    }
  };

  const activeReport = validationReports.find((r) => r.ideaId === selectedIdeaId) ?? validationReports[0];

  return (
    <div className="space-y-5 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Innovation Centre — Opportunity & AI Validation Engine
          </h2>
          <p className="text-xs text-slate-400">
            Distinguishes sourced facts from unvalidated assumptions · Multi-Agent Gemini Analysis
          </p>
        </div>
        <div className="flex gap-1.5 bg-[#070b14] p-1 rounded-lg border border-slate-800">
          {[
            ['opportunities', `Flare Opportunities (${FLARE_OPPORTUNITIES.length})`],
            ['ideas', `My Business Ideas (${ideas.length})`],
            ['validation', `Validation Reports (${validationReports.length})`],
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

      {tab === 'opportunities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FLARE_OPPORTUNITIES.map((opp) => (
            <div
              key={opp.id}
              className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl flex flex-col justify-between gap-3 text-xs"
            >
              <div className="space-y-2">
                <div className="text-[11px] text-amber-300 font-medium">
                  {opp.classification} · {opp.validationStatus}
                </div>
                <h3 className="font-display text-base font-bold text-white">{opp.title}</h3>
                <p className="text-slate-300 leading-relaxed">{opp.problemStatement}</p>
                <div className="text-slate-400">
                  <strong className="text-slate-300">Target:</strong> {opp.targetCustomer}
                </div>
                <div className="text-slate-400">
                  <strong className="text-slate-300">Protocols:</strong> {opp.relevantProtocols.join(' · ')}
                </div>
                <div className="text-slate-400">
                  <strong className="text-slate-300">Startup Assumption:</strong> {opp.startupCostAssumptionCad}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleAdoptOpportunity(opp)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Adopt Opportunity as Idea
              </button>
            </div>
          ))}
        </div>
      )}

      {tab === 'ideas' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleCreateCustomIdea}
            className="lg:col-span-1 border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-3 text-xs h-fit"
          >
            <h3 className="font-display text-sm font-bold text-sky-300">Submit Custom Business Idea</h3>
            <label className="block space-y-1">
              <span className="text-slate-300">Idea Title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Flare RWA Invoice Attestation"
                className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-300">Problem Being Solved</span>
              <textarea
                rows={2}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-300">Target Customer</span>
              <input
                type="text"
                value={targetCustomer}
                onChange={(e) => setTargetCustomer(e.target.value)}
                className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-slate-300">Proposed MVP</span>
              <textarea
                rows={2}
                value={proposedSolution}
                onChange={(e) => setProposedSolution(e.target.value)}
                className="w-full bg-[#070b14] border border-slate-700 rounded-lg px-3 py-2 text-slate-100"
              />
            </label>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              Save Business Idea
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            {ideas.length === 0 ? (
              <div className="border border-slate-800 bg-[#0d1424] p-6 rounded-xl text-center text-xs text-slate-400">
                No saved ideas yet. Submit a custom idea or adopt an opportunity from the Flare catalogue.
              </div>
            ) : (
              ideas.map((idea) => {
                const isPromoted = projects.some((p) => p.ideaId === idea.id);
                return (
                  <div
                    key={idea.id}
                    className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-bold text-white">{idea.title}</h4>
                        <div className="text-slate-400">
                          Status: {idea.status} · Protocols: {idea.flareProtocols.join(', ')}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleRunValidation(idea)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> Validate with AI Agents
                        </button>
                        <button
                          type="button"
                          disabled={isPromoted}
                          onClick={() => onPromoteToProject(idea)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-sky-400 disabled:opacity-50 text-slate-100 font-semibold"
                        >
                          {isPromoted ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> Project Created
                            </>
                          ) : (
                            <>
                              Promote to Project <ArrowRight className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                    <p className="text-slate-300">{idea.problemStatement}</p>
                    <div className="text-slate-400">Customer: {idea.targetCustomer}</div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'validation' && (
        <div className="space-y-4 text-xs">
          {validating && (
            <div className="border border-sky-500/40 bg-[#0d1424] p-5 rounded-xl text-sky-300 font-medium">
              Running 6-agent AI validation with Google Search grounding...
            </div>
          )}
          {valError && (
            <div className="border border-red-500/40 bg-red-950/30 p-4 rounded-xl text-red-200">
              {valError}
            </div>
          )}
          {!validating && activeReport ? (
            <div className="space-y-4">
              <div className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2">
                <div className="text-slate-400">
                  Generated {new Date(activeReport.generatedAt).toLocaleString()}
                </div>
                <p className="text-sm text-white font-medium">{activeReport.overallFeasibilityNote}</p>
                <p className="text-[11px] text-amber-300">{activeReport.disclaimer}</p>
                {activeReport.sources.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-2">
                    {activeReport.sources.map((s) => (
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
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeReport.agentEvaluations.map((ev) => (
                  <div key={ev.agentRole} className="border border-slate-800 bg-[#0d1424] p-4 rounded-xl space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-display text-sm font-bold text-white">{ev.agentRole}</h4>
                      <span className="text-sky-300 font-mono-tabular">Confidence: {ev.confidence}</span>
                    </div>
                    <p className="text-slate-300">{ev.summary}</p>
                    <div>
                      <div className="text-emerald-300 font-semibold">Sourced Facts</div>
                      <ul className="list-disc pl-4 text-slate-300 space-y-0.5">
                        {ev.sourcedFacts.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="text-amber-300 font-semibold">Estimates & Unvalidated Assumptions</div>
                      <ul className="list-disc pl-4 text-slate-400 space-y-0.5">
                        {ev.estimatesAndAssumptions.map((a) => (
                          <li key={a}>{a}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="text-slate-200 pt-1">
                      <strong>Next Action:</strong> {ev.recommendedAction}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            !validating && (
              <div className="border border-slate-800 bg-[#0d1424] p-6 rounded-xl text-center text-slate-400">
                Select an idea in &ldquo;My Business Ideas&rdquo; and click &ldquo;Validate with AI Agents&rdquo; to generate a grounded multi-agent report.
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
