export interface FlareNetworkConfig {
  id: 'coston2' | 'mainnet';
  name: string;
  chainId: number;
  nativeCurrency: string;
  rpcUrl: string;
  explorerUrl: string;
  docsUrl: string;
  isDefaultDev: boolean;
}

export const FLARE_NETWORKS: Record<'coston2' | 'mainnet', FlareNetworkConfig> = {
  coston2: {
    id: 'coston2',
    name: 'Flare Coston2 Testnet',
    chainId: 114,
    nativeCurrency: 'C2FLR',
    rpcUrl: 'https://coston2-api.flare.network/ext/C/rpc',
    explorerUrl: 'https://coston2-explorer.flare.network',
    docsUrl: 'https://dev.flare.network/network/overview/',
    isDefaultDev: true,
  },
  mainnet: {
    id: 'mainnet',
    name: 'Flare Mainnet',
    chainId: 14,
    nativeCurrency: 'FLR',
    rpcUrl: 'https://flare-api.flare.network/ext/C/rpc',
    explorerUrl: 'https://flare-explorer.flare.network',
    docsUrl: 'https://dev.flare.network/network/overview/',
    isDefaultDev: false,
  },
};

export interface FlareOpportunity {
  id: string;
  title: string;
  classification: string;
  problemStatement: string;
  targetCustomer: string;
  requiredSkills: string[];
  relevantProtocols: string[];
  complexity: 'Low' | 'Moderate' | 'High';
  startupCostAssumptionCad: string;
  monetizationModel: string;
  recommendedMvp: string;
  validationStatus: 'Hypothesis — Customer Demand Unvalidated';
}

export const FLARE_OPPORTUNITIES: FlareOpportunity[] = [
  {
    id: 'opp-vca-auth',
    title: 'Physical-to-Digital Collectible Authentication API',
    classification: 'Authentication & VCA Ecosystem',
    problemStatement: 'Collectors and marketplaces lack cryptographic proof linking physical graded slabs and NFC tags to verifiable provenance records.',
    targetCustomer: 'Trading card vendors, auction houses, and regional grading shops',
    requiredSkills: ['TypeScript', 'NFC/Web3', 'Solidity'],
    relevantProtocols: ['Standard EVM Contracts', 'Flare Data Connector', 'VCA Oracle'],
    complexity: 'Moderate',
    startupCostAssumptionCad: '$1,200 – $4,500 CAD (incorporation + cloud + Coston2 testing)',
    monetizationModel: 'Per-verification API credits and B2B monthly SaaS tiers',
    recommendedMvp: 'NFC/slab ID lookup portal emitting signed attestation proofs on Coston2',
    validationStatus: 'Hypothesis — Customer Demand Unvalidated',
  },
  {
    id: 'opp-custom-ftso',
    title: 'Specialized Collectible & RWA Price Index Feed',
    classification: 'Custom Oracle Data Feeds',
    problemStatement: 'DeFi and marketplace apps need transparent, documented developer-controlled custom feeds for off-chain asset benchmarks.',
    targetCustomer: 'RWA protocol builders, insurance underwriters, and marketplace operators',
    requiredSkills: ['Data Engineering', 'Solidity', 'TypeScript'],
    relevantProtocols: ['FTSO Custom Feeds', 'FTSOv2'],
    complexity: 'High',
    startupCostAssumptionCad: '$2,500 – $8,000 CAD (data licensing + feed updater infrastructure)',
    monetizationModel: 'Commercial data licensing subscriptions',
    recommendedMvp: 'Published Coston2 custom feed reader with explicit source methodology & staleness alerts',
    validationStatus: 'Hypothesis — Customer Demand Unvalidated',
  },
  {
    id: 'opp-fdc-invoice',
    title: 'Cross-Chain Commercial Payment Verification (FDC)',
    classification: 'Payment Infrastructure',
    problemStatement: 'B2B vendors accepting cross-chain payments lack automated cryptographic verification for accounting and fulfillment triggers.',
    targetCustomer: 'Web3 service agencies and cross-border SaaS merchants',
    requiredSkills: ['Viem', 'Flare Data Connector', 'Accounting Workflows'],
    relevantProtocols: ['Flare Data Connector', 'FAssets', 'Standard EVM Contracts'],
    complexity: 'High',
    startupCostAssumptionCad: '$1,500 – $5,000 CAD',
    monetizationModel: 'Invoice automation SaaS subscription (fiat-billed first)',
    recommendedMvp: 'Coston2 FDC attestation verification tool matched to invoice numbers',
    validationStatus: 'Hypothesis — Customer Demand Unvalidated',
  },
  {
    id: 'opp-ip-timestamp',
    title: 'On-Chain Intellectual Property & Audit Timestamping',
    classification: 'Digital Identity & Compliance',
    problemStatement: 'Creators and software studios need immutable, privacy-preserving SHA-256 hash proofs of designs and source releases.',
    targetCustomer: 'Independent studios, software contractors, and legal-ops teams',
    requiredSkills: ['React', 'SHA-256 Hashing', 'Solidity'],
    relevantProtocols: ['Standard EVM Contracts', 'VCA Corporate Passport'],
    complexity: 'Low',
    startupCostAssumptionCad: '$800 – $2,200 CAD',
    monetizationModel: 'Freemium SaaS + enterprise audit archive exports',
    recommendedMvp: 'Client-side file hashing + Coston2 registry contract storing only hashes (never private files)',
    validationStatus: 'Hypothesis — Customer Demand Unvalidated',
  },
  {
    id: 'opp-fcc-ai',
    title: 'Confidential Enterprise AI Verification Gateway',
    classification: 'AI Infrastructure & Confidential Compute',
    problemStatement: 'Enterprises want verifiable computation logs over sensitive datasets without exposing raw business records publicly.',
    targetCustomer: 'Healthcare analytics, fintech compliance teams, and B2B AI vendors',
    requiredSkills: ['Node.js', 'Security Engineering', 'Flare Confidential Compute'],
    relevantProtocols: ['Flare Confidential Compute (Experimental)', 'Standard EVM Contracts'],
    complexity: 'High',
    startupCostAssumptionCad: '$3,000 – $9,500 CAD',
    monetizationModel: 'Enterprise API licensing and managed compliance deployments',
    recommendedMvp: 'Isolated sandbox prototype demonstrating verifiable hash commitments before live FCC rollout',
    validationStatus: 'Hypothesis — Customer Demand Unvalidated',
  },
  {
    id: 'opp-dev-tooling',
    title: 'Flare Smart Contract Monitoring & Incident Alerting',
    classification: 'Developer Tooling & Security',
    problemStatement: 'Teams deploying contracts on Flare lack real-time anomaly alerts for ownership changes, pauses, and stale oracle feeds.',
    targetCustomer: 'Flare dApp founders and treasury multisig operators',
    requiredSkills: ['Viem', 'Node.js', 'Smart Contract Security'],
    relevantProtocols: ['FTSOv2', 'Standard EVM Contracts'],
    complexity: 'Moderate',
    startupCostAssumptionCad: '$1,000 – $3,000 CAD',
    monetizationModel: 'Monthly developer monitoring plans ($29–$199 CAD/mo)',
    recommendedMvp: 'Coston2 contract event watcher with webhook/email alert rules',
    validationStatus: 'Hypothesis — Customer Demand Unvalidated',
  },
];

export interface SmartContractBlueprint {
  name: string;
  purpose: string;
  securityControls: string[];
  soliditySource: string;
}

export const SMART_CONTRACT_BLUEPRINTS: SmartContractBlueprint[] = [
  {
    name: 'BusinessCredentialRegistry',
    purpose: 'Non-transferable privacy-preserving corporate passport credential registry (stores only hashes and public metadata, never PII or incorporation PDFs).',
    securityControls: ['AccessControl RBAC', 'Pausable emergency stop', 'Revocation registry', 'Zero PII on-chain'],
    soliditySource: `// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

contract BusinessCredentialRegistry is AccessControl, Pausable {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");

    struct Credential {
        bytes32 genesisBusinessId;
        string jurisdictionCode;
        bytes32 verificationHash;
        uint64 issuedAt;
        uint64 expiresAt;
        bool revoked;
    }

    mapping(address => Credential) private _credentials;

    event CredentialIssued(address indexed wallet, bytes32 indexed genesisBusinessId, string jurisdictionCode);
    event CredentialRevoked(address indexed wallet, bytes32 indexed genesisBusinessId, string reason);

    constructor(address adminMultisig) {
        require(adminMultisig != address(0), "Invalid multisig");
        _grantRole(DEFAULT_ADMIN_ROLE, adminMultisig);
        _grantRole(ISSUER_ROLE, adminMultisig);
    }

    function issueCredential(
        address businessWallet,
        bytes32 genesisBusinessId,
        string calldata jurisdictionCode,
        bytes32 verificationHash,
        uint64 expiresAt
    ) external onlyRole(ISSUER_ROLE) whenNotPaused {
        require(businessWallet != address(0), "Invalid wallet");
        require(expiresAt > block.timestamp, "Invalid expiry");
        _credentials[businessWallet] = Credential({
            genesisBusinessId: genesisBusinessId,
            jurisdictionCode: jurisdictionCode,
            verificationHash: verificationHash,
            issuedAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            revoked: false
        });
        emit CredentialIssued(businessWallet, genesisBusinessId, jurisdictionCode);
    }

    function revokeCredential(address businessWallet, string calldata reason) external onlyRole(ISSUER_ROLE) {
        Credential storage cred = _credentials[businessWallet];
        require(cred.issuedAt != 0, "Not issued");
        cred.revoked = true;
        emit CredentialRevoked(businessWallet, cred.genesisBusinessId, reason);
    }

    function isValidCredential(address businessWallet) external view returns (bool) {
        Credential memory cred = _credentials[businessWallet];
        return cred.issuedAt != 0 && !cred.revoked && block.timestamp <= cred.expiresAt;
    }
}`,
  },
  {
    name: 'OracleFeedRegistry',
    purpose: 'Registers developer-controlled custom feeds separately from decentralized FTSOv2 feeds, documenting methodology and staleness thresholds.',
    securityControls: ['Explicit custom-feed attribution', 'Max staleness check', 'Role-gated feed updates'],
    soliditySource: `// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

contract OracleFeedRegistry is AccessControl {
    bytes32 public constant FEED_PUBLISHER_ROLE = keccak256("FEED_PUBLISHER_ROLE");

    struct CustomFeed {
        string feedName;
        string methodologyUri;
        uint256 latestValue;
        uint8 decimals;
        uint64 updatedAt;
        uint64 maxStalenessSeconds;
        bool isDeveloperControlled;
    }

    mapping(bytes32 => CustomFeed) public feeds;

    event CustomFeedUpdated(bytes32 indexed feedId, uint256 value, uint64 updatedAt);

    constructor(address admin) {
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
        _grantRole(FEED_PUBLISHER_ROLE, admin);
    }

    function publishFeed(
        bytes32 feedId,
        string calldata feedName,
        string calldata methodologyUri,
        uint256 value,
        uint8 decimals,
        uint64 maxStalenessSeconds
    ) external onlyRole(FEED_PUBLISHER_ROLE) {
        feeds[feedId] = CustomFeed({
            feedName: feedName,
            methodologyUri: methodologyUri,
            latestValue: value,
            decimals: decimals,
            updatedAt: uint64(block.timestamp),
            maxStalenessSeconds: maxStalenessSeconds,
            isDeveloperControlled: true
        });
        emit CustomFeedUpdated(feedId, value, uint64(block.timestamp));
    }
}`,
  },
  {
    name: 'MarketplaceEscrow',
    purpose: 'Milestone-based B2B escrow for Genesis Business Exchange contracts with ReentrancyGuard and explicit buyer acceptance.',
    securityControls: ['ReentrancyGuard', 'Explicit milestone approval', 'Dispute freeze support'],
    soliditySource: `// SPDX-License-Identifier: Apache-2.0
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

contract MarketplaceEscrow is ReentrancyGuard, AccessControl {
    bytes32 public constant ARBITER_ROLE = keccak256("ARBITER_ROLE");

    struct Agreement {
        address buyer;
        address seller;
        uint256 amount;
        bool released;
        bool disputed;
    }

    mapping(bytes32 => Agreement) public agreements;

    event EscrowFunded(bytes32 indexed agreementId, address indexed buyer, address indexed seller, uint256 amount);
    event EscrowReleased(bytes32 indexed agreementId, address indexed seller, uint256 amount);

    constructor(address arbiter) {
        _grantRole(DEFAULT_ADMIN_ROLE, arbiter);
        _grantRole(ARBITER_ROLE, arbiter);
    }

    function fundAgreement(bytes32 agreementId, address seller) external payable nonReentrant {
        require(msg.value > 0, "Zero value");
        require(seller != address(0) && seller != msg.sender, "Invalid seller");
        require(agreements[agreementId].buyer == address(0), "Exists");
        agreements[agreementId] = Agreement(msg.sender, seller, msg.value, false, false);
        emit EscrowFunded(agreementId, msg.sender, seller, msg.value);
    }

    function releaseMilestone(bytes32 agreementId) external nonReentrant {
        Agreement storage ag = agreements[agreementId];
        require(msg.sender == ag.buyer, "Only buyer");
        require(!ag.released && !ag.disputed, "Locked");
        ag.released = true;
        (bool ok, ) = payable(ag.seller).call{value: ag.amount}("");
        require(ok, "Transfer failed");
        emit EscrowReleased(agreementId, ag.seller, ag.amount);
    }
}`,
  },
];
