import WalletConnection from './components/WalletConnection';
import CorporateControl from './components/CorporateControl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { MapPin, X } from 'lucide-react';
import InteriorStudio from './world/InteriorStudio';
import { DEFAULT_HUMAN, normalizeHuman, type HumanAppearance } from './world/humanAvatar';
import GenesisCityCanvas, { type SpatialPeer } from './world/GenesisCityCanvas';
import { getDistrictMeta, type CityDistrictMeta } from './world/districts';
import TitleScreen from './components/TitleScreen';
import GenesisHud from './components/GenesisHud';
import CityHallWorkspace from './components/CityHallWorkspace';
import InnovationWorkspace from './components/InnovationWorkspace';
import FlareWorkspace from './components/FlareWorkspace';
import {
  CapitalWorkspace,
  DeveloperWorkspace,
  HeadquartersWorkspace,
  LegalAndAdminWorkspace,
  MarketplaceWorkspace,
} from './components/OperationsWorkspaces';
import { ErrorBoundary } from './components/ErrorBoundary';
import { INITIAL_AI_WORKFORCE, calculateProgression } from './domain/businessLogic';
import {
  loadUserWorkspace,
  saveUserWorkspace,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './services/firebaseClient';
import type {
  AIAgentWorker,
  AgentTask,
  BusinessIdea,
  BusinessProject,
  ComplianceTask,
  CorporatePassport,
  DevProjectArtifact,
  DistrictId,
  FinancialAssumptions,
  IncorporationApplication,
  IntakeProfile,
  MarketplaceListing,
  ValidationReport,
} from './domain/types';

const STORAGE_KEY = 'vca_genesis_workspace_v1';

interface PersistedWorkspaceState {
  exploredDistricts: string[];
  intake: IntakeProfile;
  ideas: BusinessIdea[];
  validationReports: ValidationReport[];
  projects: BusinessProject[];
  incorporationApps: IncorporationApplication[];
  complianceTasks: ComplianceTask[];
  aiAgents: AIAgentWorker[];
  agentTasks: AgentTask[];
  devProjects: DevProjectArtifact[];
  financialAssumptions: FinancialAssumptions;
  passport: CorporatePassport;
  customListings: MarketplaceListing[];
  onboardingDone: boolean;
}

function createInitialState(): PersistedWorkspaceState {
  const now = new Date().toISOString();
  return {
    exploredDistricts: ['city-hall'],
    intake: {
      id: 'intake-primary',
      residenceCountry: 'CA',
      residenceRegion: 'AB',
      incorporationCountry: 'CA',
      incorporationJurisdictionId: 'ca-federal',
      operatingLocations: ['Alberta'],
      proposedName: '',
      businessActivities: 'Flare FTSOv2 & VCA software infrastructure',
      founderCount: 1,
      ownerCount: 1,
      expectedAnnualRevenueCad: 120000,
      expectedEmployees: 1,
      startupBudgetCad: 5000,
      targetCustomers: 'B2B Web3 & Enterprise teams',
      operationModel: 'Online',
      plansToRaiseCapital: false,
      hasIntellectualProperty: true,
      cryptoActivities: ['Software / Analytics Only (No Custody)'],
      flareProtocols: ['FTSOv2'],
      requiresPaymentProcessing: true,
      crossBorderOperations: false,
      updatedAt: now,
    },
    ideas: [],
    validationReports: [],
    projects: [],
    incorporationApps: [],
    complianceTasks: [],
    aiAgents: INITIAL_AI_WORKFORCE,
    agentTasks: [],
    devProjects: [],
    financialAssumptions: {
      monthlyCustomersStart: 8,
      monthlyCustomerGrowthPct: 12,
      arpuMonthlyCad: 149,
      cogsPct: 18,
      monthlyFixedOpExCad: 1600,
      initialCapitalCad: 6000,
      actualRecordedRevenueCad: 0,
    },
    passport: {
      genesisBusinessId: 'VCA-GEN-0001',
      legalName: 'Unregistered Draft Venture',
      jurisdictionId: 'ca-federal',
      entityType: 'Draft Entity',
      verificationStatus: 'Unverified Draft',
      walletSignatureVerified: false,
      publicContractAddresses: [],
      credentialHistory: [],
      privacyNotice:
        'Privacy Protected: SIN, SSN, tax IDs, passports, banking data, and private shareholder agreements are NEVER published on-chain.',
    },
    customListings: [],
    onboardingDone: false,
  };
}

function loadLocalState(): PersistedWorkspaceState {
  const fallback = createInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedWorkspaceState>;
    return {
      ...fallback,
      ...parsed,
      intake: { ...fallback.intake, ...(parsed.intake ?? {}) },
      financialAssumptions: { ...fallback.financialAssumptions, ...(parsed.financialAssumptions ?? {}) },
      passport: { ...fallback.passport, ...(parsed.passport ?? {}) },
    };
  } catch {
    return fallback;
  }
}

export default function App() {
  const isAutostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [workspace, setWorkspace] = useState<PersistedWorkspaceState>(() => loadLocalState());
  const [gameState, setGameState] = useState<'title' | 'playing' | 'paused'>(
    isAutostart ? 'playing' : 'title',
  );
  const [activeDistrict, setActiveDistrict] = useState<DistrictId | null>(null);
  const [interiorDistrict,setInteriorDistrict]=useState<DistrictId|null>(null);
  const [interiorProject,setInteriorProject]=useState<{name:string;category:string;url:string}|null>(null);
  const [selectedCitizen,setSelectedCitizen]=useState<string|null>(null);
  const [nearDistrict, setNearDistrict] = useState<CityDistrictMeta | null>(null);
  const [teleportTarget, setTeleportTarget] = useState<DistrictId | null>(null);
  const [playerPos, setPlayerPos] = useState({ x: 0, z: 14 });
  const [peers, setPeers] = useState<SpatialPeer[]>([]);

  // HUD & Simulation Settings
  const [cameraPerspective, setCameraPerspective] = useState<'third' | 'first'>('third');
  const [dayNightMode, setDayNightMode] = useState<'night' | 'dusk' | 'day'>('night');
  const [qualityPreset, setQualityPreset] = useState<'low' | 'medium' | 'high' | 'ultra'>('high');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showMinimap, setShowMinimap] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showCommandTerminal, setShowCommandTerminal] = useState(false);
  const [portrait,setPortrait]=useState(()=>{try{return localStorage.getItem('vca-avatar-portrait')||''}catch{return ''}});
  const [portraitError,setPortraitError]=useState('');
  const photoJob=useRef(0);
  async function applyPortrait(file?:File){
    const job=++photoJob.current;setPortraitError('');
    if(!file){setPortrait('');try{localStorage.removeItem('vca-avatar-portrait')}catch{}return;}
    if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>12*1024*1024){setPortraitError('Choose a JPG, PNG or WebP under 12 MB.');return;}
    const url=URL.createObjectURL(file);
    try{const img=new Image();img.src=url;await img.decode();if(job!==photoJob.current)return;
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=320;
      const w=Math.min(img.width,img.height*.8),h=w/.8;
      canvas.getContext('2d')!.drawImage(img,(img.width-w)/2,(img.height-h)/2,w,h,0,0,256,320);
      const result=canvas.toDataURL('image/jpeg',.86);setPortrait(result);
      try{localStorage.setItem('vca-avatar-portrait',result)}catch{setPortraitError('Applied for this session. Device storage is full.')}
    }catch{if(job===photoJob.current)setPortraitError('This image could not be opened.')}finally{URL.revokeObjectURL(url)}
  }
  const [characterOpen,setCharacterOpen]=useState(false);
  const [human,setHuman]=useState<HumanAppearance>(()=>{try{return normalizeHuman(JSON.parse(localStorage.getItem('genesis_human_v1')||'null'));}catch{return DEFAULT_HUMAN;}});
  useEffect(()=>{try{localStorage.setItem('genesis_human_v1',JSON.stringify(human));}catch{}},[human]);
  const [character,setCharacter]=useState(()=>{
    const defaults={accent:'#38bdf8',suit:'#0f172a',armor:'#cbd5e1',helmet:'standard' as 'standard'|'pilot'|'executive'};
    try {
      const raw=JSON.parse(localStorage.getItem('genesis_character_v1')||'null');
      if(!raw)return defaults;
      const color=(v:unknown,f:string)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:f;
      return {accent:color(raw.accent,defaults.accent),suit:color(raw.suit,defaults.suit),armor:color(raw.armor,defaults.armor),helmet:raw.helmet==='pilot'?'pilot' as const:raw.helmet==='executive'?'executive' as const:'standard' as const};
    }catch{return defaults;}
  });
  useEffect(()=>{try{localStorage.setItem('genesis_character_v1',JSON.stringify(character));}catch{}},[character]);

  // Firebase Auth & Sync State
  const [user, setUser] = useState<User | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState('Local Save');
  const cloudLoadedRef = useRef(false);
  const peerSessionId = useMemo(() => {
    if (typeof window === 'undefined') return 'peer-default';
    const existing = sessionStorage.getItem('vca_genesis_peer_id');
    if (existing) return existing;
    const id = `peer-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('vca_genesis_peer_id', id);
    return id;
  }, []);

  const touchInputRef = useRef({ moveX: 0, moveZ: 0, jump: false,lookX:0,lookY:0,interact:false });

  // Sync body state attribute for keyboard/automation verification
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  // Persist workspace to localStorage immediately
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [workspace]);

  // Firebase Auth listener & cloud workspace load
  useEffect(() => {
    return subscribeAuth(async (nextUser) => {
      setUser(nextUser);
      if (nextUser && nextUser.emailVerified) {
        setCloudSyncStatus('Loading Cloud...');
        try {
          const remote = await loadUserWorkspace(nextUser.uid);
          if (remote) {
            setWorkspace((prev) => ({
              ...prev,
              exploredDistricts: Array.isArray(remote.exploredDistricts)
                ? (remote.exploredDistricts as string[])
                : prev.exploredDistricts,
              ideas: Array.isArray(remote.ideas) ? (remote.ideas as BusinessIdea[]) : prev.ideas,
              validationReports: Array.isArray(remote.validationReports)
                ? (remote.validationReports as ValidationReport[])
                : prev.validationReports,
              projects: Array.isArray(remote.projects)
                ? (remote.projects as BusinessProject[])
                : prev.projects,
              incorporationApps: Array.isArray(remote.incorporationApps)
                ? (remote.incorporationApps as IncorporationApplication[])
                : prev.incorporationApps,
              complianceTasks: Array.isArray(remote.complianceTasks)
                ? (remote.complianceTasks as ComplianceTask[])
                : prev.complianceTasks,
              aiAgents: Array.isArray(remote.aiAgents)
                ? (remote.aiAgents as AIAgentWorker[])
                : prev.aiAgents,
              agentTasks: Array.isArray(remote.agentTasks)
                ? (remote.agentTasks as AgentTask[])
                : prev.agentTasks,
              devProjects: Array.isArray(remote.devProjects)
                ? (remote.devProjects as DevProjectArtifact[])
                : prev.devProjects,
              intake: remote.intake
                ? ({ ...prev.intake, ...(remote.intake as Partial<IntakeProfile>) } as IntakeProfile)
                : prev.intake,
              financialAssumptions: remote.financialAssumptions
                ? ({
                    ...prev.financialAssumptions,
                    ...(remote.financialAssumptions as Partial<FinancialAssumptions>),
                  } as FinancialAssumptions)
                : prev.financialAssumptions,
              passport: remote.passport
                ? ({ ...prev.passport, ...(remote.passport as Partial<CorporatePassport>) } as CorporatePassport)
                : prev.passport,
            }));
          }
          cloudLoadedRef.current = true;
          setCloudSyncStatus('Cloud Synced');
        } catch {
          setCloudSyncStatus('Cloud Read Restricted');
        }
      } else {
        cloudLoadedRef.current = false;
        setCloudSyncStatus('Local Save');
      }
    });
  }, []);

  // Debounced Firestore sync (strictly sending only the 12 schema-permitted keys)
  useEffect(() => {
    if (!user || !user.emailVerified || !cloudLoadedRef.current) return;
    setCloudSyncStatus('Saving...');
    const timer = window.setTimeout(async () => {
      try {
        await saveUserWorkspace(user.uid, user.displayName || user.email || 'Founder', {
          exploredDistricts: workspace.exploredDistricts.slice(0, 20),
          ideas: workspace.ideas.slice(0, 50),
          validationReports: workspace.validationReports.slice(0, 25),
          projects: workspace.projects.slice(0, 25),
          incorporationApps: workspace.incorporationApps.slice(0, 20),
          complianceTasks: workspace.complianceTasks.slice(0, 100),
          aiAgents: workspace.aiAgents.slice(0, 20),
          agentTasks: workspace.agentTasks.slice(0, 50),
          devProjects: workspace.devProjects.slice(0, 25),
          intake: workspace.intake,
          financialAssumptions: workspace.financialAssumptions,
          passport: workspace.passport,
        });
        setCloudSyncStatus('Cloud Synced');
      } catch {
        setCloudSyncStatus('Cloud Sync Error');
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [workspace, user]);

  // Global keyboard shortcuts (when playing & not typing in an input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        if (e.key === 'Escape') {
          setShowCommandTerminal(false);
        }
        return;
      }

      if (gameState === 'title') return;
      if(interiorDistrict){if(e.key==='Escape'){if(activeDistrict)setActiveDistrict(null);else{setTeleportTarget(interiorDistrict);setInteriorDistrict(null);}}return;}

      if (e.key === 'Escape') {
        if (showCommandTerminal) {
          setShowCommandTerminal(false);
        } else if (activeDistrict) {
          setActiveDistrict(null);
        } else {
          setGameState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
        }
      } else if (e.code === 'KeyP' && !activeDistrict && !showCommandTerminal) {
        setGameState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
      } else if (e.code === 'KeyV' && !activeDistrict && !showCommandTerminal) {
        setCameraPerspective((prev) => (prev === 'third' ? 'first' : 'third'));
      } else if (e.code === 'KeyM' && !activeDistrict && !showCommandTerminal) {
        setShowMinimap((prev) => !prev);
      } else if (e.code === 'KeyH' && !activeDistrict && !showCommandTerminal) {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === '/' && !activeDistrict) {
        e.preventDefault();
        setShowCommandTerminal(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState, activeDistrict, showCommandTerminal,interiorDistrict]);

  const progression = useMemo(
    () =>
      calculateProgression({
        exploredDistrictsCount: workspace.exploredDistricts.length,
        savedIdeasCount: workspace.ideas.length,
        validatedReportsCount: workspace.validationReports.length,
        projectsCount: workspace.projects.length,
        incorporationAppsPrepared: workspace.incorporationApps.length,
        walletSignatureVerified: workspace.passport.walletSignatureVerified,
        verifiedCorporateCredentialsCount:
          workspace.passport.verificationStatus === 'Verified Credential Active' ? 1 : 0,
        aiTasksCompletedCount: workspace.agentTasks.length,
        deployedContractsCount: workspace.devProjects.length,
      }),
    [workspace],
  );

  const handleEnterCity = useCallback(() => {
    setGameState('playing');
    if (!workspace.onboardingDone && !isAutostart) {
      setShowOnboarding(true);
    }
  }, [workspace.onboardingDone, isAutostart]);

  const handleSelectDistrict = useCallback((id: DistrictId, shouldTeleport = false) => {
    setActiveDistrict(id);
    if (shouldTeleport && id !== 'admin') {
      const target = id === 'genie-portal' ? 'vca-auth' : id;
      setTeleportTarget(target);
    }
    setWorkspace((prev) =>
      prev.exploredDistricts.includes(id)
        ? prev
        : { ...prev, exploredDistricts: [...prev.exploredDistricts, id] },
    );
  }, []);

  const enterInterior=useCallback((id:DistrictId)=>{setInteriorProject(null);if(!getDistrictMeta(id)){handleSelectDistrict(id,false);return;}setInteriorDistrict(id);setActiveDistrict(null);setSelectedCitizen(null);setCharacterOpen(false);setTeleportTarget(null);setWorkspace(prev=>prev.exploredDistricts.includes(id)?prev:{...prev,exploredDistricts:[...prev.exploredDistricts,id]});},[handleSelectDistrict]);
  const enterProject=(id:DistrictId,project:{name:string;category:string;url:string})=>{enterInterior(id);setInteriorProject(project);};
  const exitInterior=()=>{setInteriorProject(null);if(interiorDistrict)setTeleportTarget(interiorDistrict);setActiveDistrict(null);setInteriorDistrict(null);};

  const handleDismissOnboarding = useCallback(
    (targetDistrict?: DistrictId) => {
      setShowOnboarding(false);
      setWorkspace((prev) => ({ ...prev, onboardingDone: true }));
      if (targetDistrict) {
        handleSelectDistrict(targetDistrict, true);
      }
    },
    [handleSelectDistrict],
  );

  const handlePlayerMove = useCallback(
    (x: number, z: number) => {
      setPlayerPos({ x, z });
      fetch('/api/world/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: peerSessionId,
          name: user?.displayName || workspace.intake.proposedName || 'Founder',
          x,
          z,
          district: activeDistrict ?? nearDistrict?.id ?? 'plaza',
          accent: character.accent,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.peers) setPeers(data.peers);
        })
        .catch(() => {});
    },
    [peerSessionId, user, workspace.intake.proposedName, activeDistrict, nearDistrict, character.accent],
  );

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
    } catch {
      // Popup closed or blocked in embedded iframe
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUser();
  }, []);

  const handleExportAllData = useCallback(() => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vca_genesis_export_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [workspace]);

  const activeDistrictMeta = useMemo(() => {
    if (!activeDistrict) return null;
    if (activeDistrict === 'admin') {
      return {
        name: 'Legal, Privacy & Integration Status Centre',
        subtitle: 'Platform Disclosures, Data Export & System Readiness',
        officerName: 'Elena Morales',
        officerTitle: 'Governance & Compliance Lead',
      };
    }
    if (activeDistrict === 'genie-portal') {
      return getDistrictMeta('vca-auth');
    }
    return getDistrictMeta(activeDistrict);
  }, [activeDistrict]);

  return (
    <ErrorBoundary>
      <div className="relative w-screen h-screen overflow-hidden bg-[#070b14] text-slate-100 select-none">
        {/* Full-bleed 3D Three.js Genesis City Canvas */}
        <GenesisCityCanvas
          mapOpen={showMinimap}
          setMapOpen={setShowMinimap}
          gameState={interiorDistrict || activeDistrict || showOnboarding || showCommandTerminal ? 'paused' : gameState}
          suspended={!!interiorDistrict}
          avatarAppearance={human}
          qualityPreset={qualityPreset}
          cameraPerspective={cameraPerspective}
          dayNightMode={dayNightMode}
          hqLevel={progression.level}
          teleportTarget={teleportTarget}
          onTeleportComplete={() => setTeleportTarget(null)}
          onSelectDistrict={enterInterior}
          onEnterProject={enterProject}
          onNearDistrictChange={setNearDistrict}
          onPlayerMove={handlePlayerMove}
          peers={peers}
          agents={workspace.aiAgents}
          agentTasks={workspace.agentTasks}
          onSelectAgent={id=>{setSelectedCitizen(id);setActiveDistrict('hq');}}
          portrait={portrait}
          avatarAccent={character.accent}
          avatarSuit={character.suit}
          avatarArmor={character.armor}
          avatarHelmet={character.helmet}
          touchInputRef={touchInputRef}
        />

        {/* Title Screen over Live City Flyover */}
        {gameState === 'title' && (
          <TitleScreen
            onStart={handleEnterCity}
            onSignIn={handleSignIn}
            userEmail={user?.email}
          />
        )}

        {gameState !== 'title' && <div className="fixed top-14 right-4 z-[45] pointer-events-auto"><WalletConnection/></div>}
        {/* Active Gameplay Perimeter HUD */}
        {gameState !== 'title' && !interiorDistrict && (
          <GenesisHud
            progression={progression}
            proposedBusinessName={workspace.intake.proposedName}
            jurisdictionId={workspace.intake.incorporationJurisdictionId}
            walletVerified={workspace.passport.walletSignatureVerified}
            userEmail={user?.email ?? null}
            cloudSyncStatus={cloudSyncStatus}
            nearDistrict={activeDistrict ? null : nearDistrict}
            playerPos={playerPos}
            cameraPerspective={cameraPerspective}
            dayNightMode={dayNightMode}
            qualityPreset={qualityPreset}
            dockCollapsed={dockCollapsed}
            showMinimap={showMinimap}
            showOnboarding={showOnboarding}
            showCommandTerminal={showCommandTerminal}
            isPaused={gameState === 'paused'}
            onToggleDock={() => setDockCollapsed((v) => !v)}
            onToggleMinimap={() => setShowMinimap((v) => !v)}
            onToggleCamera={() => setCameraPerspective((v) => (v === 'third' ? 'first' : 'third'))}
            onCycleDayNight={() =>
              setDayNightMode((v) => (v === 'night' ? 'dusk' : v === 'dusk' ? 'day' : 'night'))
            }
            onCycleQuality={() =>
              setQualityPreset((v) =>
                v === 'low' ? 'medium' : v === 'medium' ? 'high' : v === 'high' ? 'ultra' : 'low',
              )
            }
            onTogglePause={() => setGameState((v) => (v === 'playing' ? 'paused' : 'playing'))}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onSelectDistrict={handleSelectDistrict}
            onDismissOnboarding={handleDismissOnboarding}
            onToggleCommandTerminal={setShowCommandTerminal}
            onEnterNearby={enterInterior}
            onTouchLook={(dx,dy)=>{touchInputRef.current.lookX+=dx;touchInputRef.current.lookY+=dy;}}
            onTouchJump={()=>{touchInputRef.current.jump=true;}}
            onTouchInteract={()=>{touchInputRef.current.interact=true;}}
            onTouchInput={(moveX, moveZ, jump) => {
              if(!jump){touchInputRef.current.moveX=moveX;touchInputRef.current.moveZ=moveZ;}
              if (jump) touchInputRef.current.jump = true;
            }}
            onRestartOnboarding={() => setShowOnboarding(true)}
          />
        )}

        {gameState !== 'title' && !interiorDistrict && !activeDistrict && !showOnboarding && !showCommandTerminal && (
          <div className="fixed top-24 right-4 z-20 pointer-events-auto">
            <button type="button" className="rounded-lg border border-sky-500 bg-slate-950/95 px-4 py-2 text-xs font-bold" onClick={()=>{setCharacterOpen(v=>!v);setCameraPerspective('third');}}>Character Studio</button>
            {characterOpen&&<div className="mt-2 max-w-xs rounded-xl border border-slate-600 bg-slate-950/95 p-4 space-y-3 select-text">
              <div className="flex justify-between gap-4"><strong>Customize character</strong><button aria-label="Close character studio" onClick={()=>setCharacterOpen(false)}>✕</button></div>
              <p className="text-xs text-slate-400">Changes apply to your 3D avatar immediately and save on this device.</p>
              <label className="block text-sm">Avatar portrait<input className="block max-w-full mt-1 text-xs" type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void applyPortrait(file);e.target.value=''}}/></label>
              <p className="text-xs text-slate-300">Use a centered, front-facing photo. Stored on this device.</p>
              {portrait&&<div className="flex items-center gap-3"><img alt="Avatar face preview" src={portrait} className="w-10 h-12 rounded-xl object-cover"/><button onClick={()=>void applyPortrait()}>Remove portrait</button></div>}
              {portraitError&&<p role="status">{portraitError}</p>}
              {(['accent','suit','armor'] as const).map(field=><label key={field} className="flex justify-between capitalize">{field}<input type="color" value={character[field]} onChange={e=>setCharacter(v=>({...v,[field]:e.target.value}))}/></label>)}
              <label className="block">Outfit<select value={human.outfit} onChange={e=>setHuman(v=>({...v,outfit:e.target.value as HumanAppearance['outfit']}))} className="block w-full bg-slate-900 rounded p-2"><option value="business">Business attire</option><option value="casual">Casual clothing</option><option value="armor">Futuristic armor</option></select></label>
              {(['skin','hair'] as const).map(field=><label key={field} className="flex justify-between capitalize">{field}<input type="color" value={human[field]} onChange={e=>setHuman(v=>({...v,[field]:e.target.value}))}/></label>)}
              <label className="block">Hair style<select className="block w-full bg-slate-900 rounded p-2" value={human.hairStyle} onChange={e=>setHuman(v=>({...v,hairStyle:e.target.value as HumanAppearance['hairStyle']}))}><option value="short">Short</option><option value="long">Long</option><option value="bald">Bald</option></select></label>
              {human.outfit==='armor'&&<label className="block">Helmet style<select value={character.helmet} onChange={e=>setCharacter(v=>({...v,helmet:e.target.value as typeof v.helmet}))} className="block w-full mt-1 bg-slate-900 rounded p-2"><option value="standard">Genesis standard</option><option value="pilot">Pilot</option><option value="executive">Executive</option></select></label>}
              <button className="text-sky-300 text-xs" onClick={()=>{setCharacter({accent:'#38bdf8',suit:'#0f172a',armor:'#cbd5e1',helmet:'standard'});setHuman(DEFAULT_HUMAN);}}>Restore default</button>
            </div>}
          </div>
        )}

        {interiorDistrict&&<InteriorStudio key={interiorProject?.url||interiorDistrict} district={interiorDistrict} project={interiorProject||undefined} agents={workspace.aiAgents} appearance={human} suit={character.suit} accent={character.accent} quality={qualityPreset} paused={!!activeDistrict} onExit={exitInterior} onServices={()=>handleSelectDistrict(interiorDistrict,false)}/>}

        {/* District Workspace Modal */}
        {activeDistrict && activeDistrictMeta && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#060911]/82 p-3 sm:p-6">
            <div className="w-full max-w-6xl max-h-[90vh] flex flex-col bg-[#0b101c] border border-slate-700 rounded-2xl shadow-2xl overflow-hidden select-text">
              {/* District Modal Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-800 bg-[#070b14]">
                <div>
                  <div className="font-display text-base sm:text-lg font-bold text-white">
                    {activeDistrictMeta.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {activeDistrictMeta.subtitle} · Officer: {activeDistrictMeta.officerName} ({activeDistrictMeta.officerTitle})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!interiorDistrict && getDistrictMeta(activeDistrict) && <button type="button" onClick={()=>enterInterior(activeDistrict)} className="rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold">Enter 3D Building</button>}
                  {!interiorDistrict && activeDistrict !== 'admin' && (
                    <button
                      type="button"
                      onClick={() =>
                        setTeleportTarget(activeDistrict === 'genie-portal' ? 'vca-auth' : activeDistrict)
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-sky-400 text-xs text-slate-200"
                    >
                      <MapPin className="w-3.5 h-3.5 text-sky-400" /> Teleport Avatar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {setActiveDistrict(null);setSelectedCitizen(null);}}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white"
                  >
                    <X className="w-3.5 h-3.5" /> {interiorDistrict?'Return to Building':'Return to City'}
                  </button>
                </div>
              </div>

              {/* Scrollable District Workspace Body */}
              <div className="flex-1 overflow-y-auto p-5">
                {activeDistrict === 'city-hall' && (
                  <CityHallWorkspace
                    intake={workspace.intake}
                    onUpdateIntake={(next) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        intake: next,
                        passport: {
                          ...prev.passport,
                          legalName: next.proposedName || prev.passport.legalName,
                          jurisdictionId: next.incorporationJurisdictionId,
                        },
                      }))
                    }
                    incorporationApps={workspace.incorporationApps}
                    onSaveIncorporationApp={(app) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        incorporationApps: [
                          app,
                          ...prev.incorporationApps.filter((a) => a.id !== app.id),
                        ],
                        passport: {
                          ...prev.passport,
                          legalName: app.proposedName,
                          jurisdictionId: app.jurisdictionId,
                          entityType: app.structureId,
                          verificationStatus: app.userAuthorizedSubmission
                            ? 'Pending Official Evidence'
                            : prev.passport.verificationStatus,
                        },
                      }))
                    }
                    complianceTasks={workspace.complianceTasks}
                    onSetComplianceTasks={(tasks) =>
                      setWorkspace((prev) => ({ ...prev, complianceTasks: tasks }))
                    }
                  />
                )}

                {activeDistrict === 'innovation' && (
                  <InnovationWorkspace
                    ideas={workspace.ideas}
                    validationReports={workspace.validationReports}
                    projects={workspace.projects}
                    onSaveIdea={(idea) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        ideas: [idea, ...prev.ideas.filter((i) => i.id !== idea.id)],
                      }))
                    }
                    onSaveValidationReport={(report) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        validationReports: [
                          report,
                          ...prev.validationReports.filter((r) => r.id !== report.id),
                        ],
                        ideas: prev.ideas.map((i) =>
                          i.id === report.ideaId ? { ...i, status: 'Validated' } : i,
                        ),
                      }))
                    }
                    onPromoteToProject={(idea) =>
                      setWorkspace((prev) => {
                        const newProj: BusinessProject = {
                          id: `proj-${Date.now()}`,
                          name: idea.title,
                          ideaId: idea.id,
                          jurisdictionId: prev.intake.incorporationJurisdictionId,
                          structureId:
                            prev.intake.incorporationCountry === 'CA' ? 'ca-fed-corp' : 'us-llc',
                          flareClassification: idea.flareProtocols.join(', ') || 'Flare Ecosystem',
                          stage: 'MVP',
                          regulatoryRiskStatus: 'Clear',
                          regulatoryFlags: [],
                          createdAt: new Date().toISOString(),
                        };
                        return {
                          ...prev,
                          intake: {
                            ...prev.intake,
                            proposedName: prev.intake.proposedName || idea.title,
                            businessActivities: idea.proposedSolution,
                          },
                          ideas: prev.ideas.map((i) =>
                            i.id === idea.id ? { ...i, status: 'Promoted' } : i,
                          ),
                          projects: [newProj, ...prev.projects],
                        };
                      })
                    }
                  />
                )}

                {(activeDistrict === 'flare' ||
                  activeDistrict === 'vca-auth' ||
                  activeDistrict === 'genie-portal') && (
                  <FlareWorkspace
                    key={activeDistrict}
                    initialTab={
                      activeDistrict === 'vca-auth'
                        ? 'passport'
                        : activeDistrict === 'genie-portal'
                          ? 'genie'
                          : 'network'
                    }
                    passport={workspace.passport}
                    onUpdatePassport={(next) =>
                      setWorkspace((prev) => ({ ...prev, passport: next }))
                    }
                  />
                )}

                {activeDistrict === 'developer' && (
                  <DeveloperWorkspace
                    devProjects={workspace.devProjects}
                    onSaveDevProject={(proj) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        devProjects: [proj, ...prev.devProjects.filter((p) => p.id !== proj.id)],
                      }))
                    }
                  />
                )}

                {activeDistrict === 'capital' && (
                  <CapitalWorkspace
                    assumptions={workspace.financialAssumptions}
                    onUpdateAssumptions={(next) =>
                      setWorkspace((prev) => ({ ...prev, financialAssumptions: next }))
                    }
                  />
                )}

                {activeDistrict === 'marketplace' && (
                  <MarketplaceWorkspace
                    customListings={workspace.customListings}
                    onAddListing={(listing) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        customListings: [listing, ...prev.customListings],
                      }))
                    }
                  />
                )}

                {activeDistrict === 'hq' && (
                  <CorporateControl agents={workspace.aiAgents} onSaveTask={task=>setWorkspace(prev=>({...prev,agentTasks:[task,...prev.agentTasks].slice(0,50)}))}/>
                )}
                {activeDistrict === 'hq' && (
                  <HeadquartersWorkspace
                    agents={workspace.aiAgents}
                    initialAgentId={selectedCitizen}
                    tasks={workspace.agentTasks}
                    onSaveAgent={(agent) => setWorkspace(prev => ({...prev, aiAgents: prev.aiAgents.some(a=>a.id===agent.id) ? prev.aiAgents.map(a=>a.id===agent.id?agent:a) : [agent,...prev.aiAgents].slice(0,20)}))}
                    onSaveTask={(task) =>
                      setWorkspace((prev) => ({
                        ...prev,
                        agentTasks: [task, ...prev.agentTasks],
                      }))
                    }
                  />
                )}

                {(activeDistrict === 'legal' || activeDistrict === 'admin') && (
                  <LegalAndAdminWorkspace onExportAllData={handleExportAllData} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
