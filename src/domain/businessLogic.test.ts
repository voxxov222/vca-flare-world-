import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_JURISDICTIONS,
  CANADIAN_JURISDICTIONS,
  US_JURISDICTIONS,
  evaluateCrossBorder,
  evaluateRegulatoryRisk,
  getJurisdictionById,
} from './jurisdictions';
import {
  calculateFinancialModel,
  calculateProgression,
  generateComplianceCalendar,
  generateJurisdictionDocuments,
  transitionTaskStatus,
} from './businessLogic';

test('Jurisdiction Rules Engine covers all 14 Canadian and 51 US (50 states + DC) jurisdictions', () => {
  assert.equal(CANADIAN_JURISDICTIONS.length, 14);
  assert.equal(US_JURISDICTIONS.length, 51);
  assert.equal(ALL_JURISDICTIONS.length, 65);
  assert.ok(getJurisdictionById('ca-federal'));
  assert.ok(getJurisdictionById('ca-ab'));
  assert.ok(getJurisdictionById('us-de'));
  assert.ok(getJurisdictionById('us-wy'));
  assert.ok(getJurisdictionById('us-dc'));
});

test('Regulatory Risk Gate blocks crypto custody and money transmission live activation', () => {
  const clearFlags = evaluateRegulatoryRisk([
    'Software Development',
    'FTSOv2 Analytics',
    'Software / Analytics Only (No Custody)',
  ]);
  assert.equal(clearFlags.length, 0);

  const highRiskFlags = evaluateRegulatoryRisk(['Cryptocurrency Custody', 'Money Transmission']);
  assert.equal(highRiskFlags.length, 2);
  assert.ok(highRiskFlags.every((f) => f.blocksLiveActivation));
});

test('Cross-border engine detects IRS Form 5472 and immigration disclaimer for Canadian forming US LLC', () => {
  const assessment = evaluateCrossBorder({
    residenceCountry: 'CA',
    incorporationCountry: 'US',
    incorporationJurisdictionId: 'us-wy',
    crossBorderOperations: true,
    cryptoActivities: [],
  });
  assert.equal(assessment.applicable, true);
  assert.equal(assessment.form5472Required, true);
  assert.equal(assessment.requiresProfessionalReview, true);
  assert.match(assessment.immigrationDisclosure, /does NOT grant immigration status/i);
});

test('State machine blocks Verified complete without evidence and Submitted without user approval', () => {
  const unverified = transitionTaskStatus('Submitted', 'Verified complete', { evidenceVerified: false });
  assert.equal(unverified.allowed, false);
  assert.equal(unverified.status, 'Submitted');

  const unapproved = transitionTaskStatus('Draft prepared', 'Submitted', { userApproved: false });
  assert.equal(unapproved.allowed, false);

  const verified = transitionTaskStatus('Verification pending', 'Verified complete', { evidenceVerified: true });
  assert.equal(verified.allowed, true);
  assert.equal(verified.status, 'Verified complete');
});

test('Financial model computes gross profit, net profit, and break-even month accurately', () => {
  const model = calculateFinancialModel({
    monthlyCustomersStart: 10,
    monthlyCustomerGrowthPct: 20,
    arpuMonthlyCad: 100,
    cogsPct: 20,
    monthlyFixedOpExCad: 1500,
    initialCapitalCad: 10000,
    actualRecordedRevenueCad: 0,
  });
  assert.equal(model.rows.length, 36);
  // Month 1: 10 * 100 = 1000 rev, 200 cogs, 800 gross, -700 net
  assert.equal(model.rows[0].projectedRevenueCad, 1000);
  assert.equal(model.rows[0].grossProfitCad, 800);
  assert.equal(model.rows[0].netProfitCad, -700);
  assert.ok(model.breakEvenMonth !== null && model.breakEvenMonth > 1);
});

test('Document generation marks outputs as drafts and applies jurisdiction-specific calendar', () => {
  const docs = generateJurisdictionDocuments({
    proposedName: 'Aurora Telemetry Inc.',
    numberedOption: false,
    jurisdictionId: 'ca-ab',
    structureId: 'ca-prov-corp',
    registeredOfficeAddress: '100 Jasper Ave, Edmonton, AB',
    directors: ['Alex Mercer'],
    incorporators: ['Alex Mercer'],
    shareholders: ['Alex Mercer (100%)'],
    shareStructure: '100 Class A Common',
  });
  assert.equal(docs.length, 3);
  assert.match(docs[0].content, /DRAFT/);
  assert.match(docs[0].content, /Alberta/);

  const caCal = generateComplianceCalendar('biz-1', 'ca-ab', '2026-12-01');
  const usCal = generateComplianceCalendar('biz-2', 'us-de', '2026-12-01');
  assert.ok(caCal.some((t) => t.title.includes('CRA Business Number')));
  assert.ok(usCal.some((t) => t.title.includes('IRS Employer Identification Number')));
});

test('Progression level advances accurately from verified milestones', () => {
  const explorer = calculateProgression({
    exploredDistrictsCount: 1,
    savedIdeasCount: 0,
    validatedReportsCount: 0,
    projectsCount: 0,
    incorporationAppsPrepared: 0,
    walletSignatureVerified: false,
    verifiedCorporateCredentialsCount: 0,
    aiTasksCompletedCount: 0,
    deployedContractsCount: 0,
  });
  assert.equal(explorer.level, 1);

  const verifiedFounder = calculateProgression({
    exploredDistrictsCount: 4,
    savedIdeasCount: 1,
    validatedReportsCount: 1,
    projectsCount: 1,
    incorporationAppsPrepared: 1,
    walletSignatureVerified: true,
    verifiedCorporateCredentialsCount: 1,
    aiTasksCompletedCount: 1,
    deployedContractsCount: 1,
  });
  assert.ok(verifiedFounder.level >= 5);
});
