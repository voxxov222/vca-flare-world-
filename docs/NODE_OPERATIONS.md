# VCA Genesis Node Operations Centre

Open Flare Network Centre > Node Operations Centre. This is an interactive deployment workbench, not a blockchain running inside the game.

## Real deployment: private, pruned RPC node

- Use a dedicated Ubuntu/Linux machine, Docker Engine with Compose, Python 3.10+, and an existing writable SSD mount. The local controller currently targets a standard local Docker socket, not rootless/remote Docker.
- Consult the official [requirements](https://dev.flare.network/run-node/system-requirements) and [Docker deployment guide](https://dev.flare.network/run-node/using-docker). Baseline pruned storage: Coston2 250 GB; Mainnet 1 TB. Both require 4 cores and 16 GB RAM; allow disk growth and verify disk I/O. Host preflight checks logical CPUs, RAM, free space, total filesystem capacity and Docker availability, not actual SSD throughput or uptime.
- Review a compatible stable version at https://hub.docker.com/r/flarefoundation/go-flare/tags. No floating latest tag.
- Download and inspect public/vca-node-host.py. Transfer it to your authorized host. Run as a non-root operator who already has authorized Docker access:
  `python3 vca-node-host.py --network coston2 --tag vX.Y.Z --data-dir /mnt/flare-data`
  Replace the tag and directory. No disk formatting, package installation, server rental or cloud API credentials are performed by this script.
- Open http://127.0.0.1:8765 locally. For a remote host, establish an SSH local port forward: `ssh -L 8765:127.0.0.1:8765 user@your-host`. Review preflight, then explicitly click Deploy/start. Check actual health, block age and logs. Node may take considerable time to synchronize.
- Peer port 9651/tcp is mapped; the operator must configure firewall/network as appropriate. RPC 9650 binds only to loopback. Never expose management port 8765. Do not proxy this private controller to the internet. Docker access is highly privileged; review the controller and host configuration.
- The controller generates a fixed Compose JSON file with persistent chain database, config, logs and staking directory. It refuses differing existing configuration rather than overwriting it. Stop preserves volumes. Version upgrades and backups are manual.
- Health requires a matching chain ID, healthy node endpoint, eth_syncing false and a recent block. The JSON export excludes logs. Import it into the in-game monitor; reports are self-reported and not independently attested. Fresh reports expire visually after two minutes.

## MCP integration
Server relay uses the official https://mcp.flare.network Streamable HTTP endpoint with legacy protocol negotiation, a fixed destination, bounded response bodies, timeouts and a small read-only tool allowlist. Four tools: chain_get_status, network_get_info, ftso_get_feeds (four named feeds), ftso_list_feeds. No generic tool proxy, signing, unsigned transaction builder, private RPC URL submission, or host remote commands. Cache and rate limits are process-local. Public MCP chain state is separate from the user's local host evidence.

## Not yet implemented
Hosted orchestration, continuous authenticated host-to-cloud telemetry, visual provisioning of third-party machines, validator registration/stake, FSP/Flare Entity deployment, arbitrary MCP tool calls, FDC/FAssets/FCC/Smart Accounts transactions, billing and reward claims. Validator and Flare Entity selections are design guidance only. Validator registration and full reward participation have additional official requirements; never serve public RPC from a validator.

## Release checks
- CI: typecheck and build; compile Python with python3 -m py_compile public/vca-node-host.py.
- On an authorized testnet host: validate persistent Docker mounts, compatible pinned image, health checks, correct chain, restart/stop without database loss, local-only bindings and sufficient space. Exercise rejection of cross-origin requests and invalid action tokens.
- Verify hosted MCP calls against official responses and outages, network switching, rate limiting, expired reports, mobile usability.
- Do not describe a node as deployed until the physical host actually confirms it. Do not represent the visual racks as physical infrastructure.
