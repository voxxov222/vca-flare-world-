import type { DistrictId } from '../domain/types';

export interface CityDistrictMeta {
  id: DistrictId;
  name: string;
  shortName: string;
  subtitle: string;
  position: [number, number, number];
  spawnPoint: [number, number, number];
  footprintRadius: number;
  accentColor: string;
  accentHex: number;
  officerName: string;
  officerTitle: string;
  keyAction: string;
}

export const CITY_DISTRICTS: CityDistrictMeta[] = [
  {
    id: 'city-hall',
    name: 'Genesis City Hall',
    shortName: 'City Hall',
    subtitle: 'International Business Registry · Canada & U.S.',
    position: [-30, 0, -14],
    spawnPoint: [-19, 0, -10],
    footprintRadius: 9,
    accentColor: '#38bdf8',
    accentHex: 0x38bdf8,
    officerName: 'Director Vance',
    officerTitle: 'Corporate Formation Officer',
    keyAction: 'Form & Register Real Company',
  },
  {
    id: 'innovation',
    name: 'Innovation Centre',
    shortName: 'Innovation',
    subtitle: 'AI Research Lab & Opportunity Engine',
    position: [30, 0, -14],
    spawnPoint: [19, 0, -10],
    footprintRadius: 9,
    accentColor: '#2563eb',
    accentHex: 0x2563eb,
    officerName: 'Dr. Nadia Chen',
    officerTitle: 'Lead Validation Analyst',
    keyAction: 'Discover & Validate Business Ideas',
  },
  {
    id: 'flare',
    name: 'Flare Network Centre',
    shortName: 'Flare Hub',
    subtitle: 'Live Coston2 & Mainnet Telemetry · FTSOv2 · FDC',
    position: [0, 0, -28],
    spawnPoint: [0, 0, -14],
    footprintRadius: 10,
    accentColor: '#dc2626',
    accentHex: 0xdc2626,
    officerName: 'Architect Solis',
    officerTitle: 'Flare Protocol Engineer',
    keyAction: 'Inspect Live FTSOv2 & Coston2',
  },
  {
    id: 'developer',
    name: 'Developer District',
    shortName: 'Dev Studio',
    subtitle: 'AI App, API & Smart Contract Sandbox',
    position: [-34, 0, 14],
    spawnPoint: [-22, 0, 14],
    footprintRadius: 8.5,
    accentColor: '#38bdf8',
    accentHex: 0x38bdf8,
    officerName: 'Kaelen Vance',
    officerTitle: 'Principal Systems Architect',
    keyAction: 'Build & Export MVP Code',
  },
  {
    id: 'capital',
    name: 'Capital District',
    shortName: 'Capital',
    subtitle: 'Financial Modelling, P&L & Grant Prep',
    position: [34, 0, 14],
    spawnPoint: [22, 0, 14],
    footprintRadius: 8.5,
    accentColor: '#cbd5e1',
    accentHex: 0xcbd5e1,
    officerName: 'Marcus Thorne',
    officerTitle: 'Financial Systems Lead',
    keyAction: 'Model Unit Economics & Break-Even',
  },
  {
    id: 'marketplace',
    name: 'Global Marketplace',
    shortName: 'Marketplace',
    subtitle: 'B2B Genesis Business Exchange & Storefronts',
    position: [-22, 0, 34],
    spawnPoint: [-14, 0, 24],
    footprintRadius: 8.5,
    accentColor: '#2563eb',
    accentHex: 0x2563eb,
    officerName: 'Sora Takahashi',
    officerTitle: 'Commerce & Escrow Lead',
    keyAction: 'Publish & Browse Commercial Listings',
  },
  {
    id: 'legal',
    name: 'Legal & Risk District',
    shortName: 'Legal & Risk',
    subtitle: 'Regulatory Gate, Governance & Privacy',
    position: [22, 0, 34],
    spawnPoint: [14, 0, 24],
    footprintRadius: 8.5,
    accentColor: '#dc2626',
    accentHex: 0xdc2626,
    officerName: 'Elena Morales',
    officerTitle: 'Compliance Research Specialist',
    keyAction: 'Run Regulatory Gate & Draft Templates',
  },
  {
    id: 'hq',
    name: 'VCA Corporate Headquarters',
    shortName: 'VCA HQ',
    subtitle: 'Business OS, AI Workforce & Operations',
    position: [-14, 0, -48],
    spawnPoint: [-10, 0, -35],
    footprintRadius: 8,
    accentColor: '#38bdf8',
    accentHex: 0x38bdf8,
    officerName: 'HQ Chief of Staff',
    officerTitle: 'AI Operations Coordinator',
    keyAction: 'Command AI Workforce & Manage Ops',
  },
  {
    id: 'vca-auth',
    name: 'VCA Authentication & Genie Portal',
    shortName: 'VCA & Genie',
    subtitle: 'Corporate Passport, Collectible Oracle & Genie 4',
    position: [14, 0, -48],
    spawnPoint: [10, 0, -35],
    footprintRadius: 8,
    accentColor: '#dc2626',
    accentHex: 0xdc2626,
    officerName: 'VCA Verifier',
    officerTitle: 'Credential & Oracle Custodian',
    keyAction: 'Verify Wallet & Corporate Passport',
  },
];

export function getDistrictMeta(id: DistrictId): CityDistrictMeta | undefined {
  return CITY_DISTRICTS.find((d) => d.id === id);
}
