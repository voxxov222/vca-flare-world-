# VCA City — Genesis Planet

This is the working plan for Todd Osmond, founder of Verified Card Authority. It says what already exists, which way to build the city, and what has to happen in what order. The 3D city and the business software stay separate. A problem in the city must not take down the card business, and the card business must not need the city in order to run.

The city people can open today is the website at [vca-flare-world.vercel.app](https://vca-flare-world.vercel.app/). This plan keeps that website working. New work lands on a preview link first. Nothing here is merged into the live site until Todd says so.

## What exists today

### The live world (`vca-flare-world-`)

- A browser city built with React and Three.js. It draws with WebGL2. It is not a Unity project and it is not an Unreal project.
- It is hosted on Vercel. Phones can open it. There is already a touch joystick, look pad, jump, and a Use button.
- The city is a flat business district: City Hall, Innovation, Flare, Developer, Capital, Marketplace, Legal, headquarters, and the VCA portal, plus a plaza, streets, and walking people.
- There is already one elevated loop, the Genesis Loop. One train carries the visitor to a project stop. It speeds up, brakes, opens doors, has a simple carriage, a spoken announcement, and a Skip ride button. The stops on that loop are Flare ecosystem projects, not a city transit network. There is no ground-level train line and there was no underground line.
- The “planet” view is a small globe in the map panel. The city itself is not yet a sphere you walk on.
- Accounts use Firebase (Google sign-in and saved company work). The wallet button can connect to Flare mainnet and the Coston2 testnet when a WalletConnect project id is set. It does not send money.
- A private server route can read Flare prices and balances when an operator key is set. It does not mint tokens or move funds.
- Payments, company filing, and “verified” identity inside the city are previews. They are labeled as drafts. They are not live government filings and they are not a bank.

### The other three products (left untouched)

- **Enterprise OS** (`vca-enterprise-os`) is a local Python service and a short C# file meant to be copied into a future Unity scene. It stores demo company records on the machine it runs on. It does not file a real company, and it is not connected to the live city.
- **Slabook** (`vca-slabook-apk-`) is the card product: a website and an Android app for scanning, grading help, slabs, and collector records. NFT certificates, when used, are testnet only (Flare Coston2 or the XRP Ledger testnet) unless a separate switch is turned on. That product deploys on its own.
- **Business plan** (`Vca-business-plan-`) is a separate website for the company story and figures. It is not the 3D world.

## What must be kept

- The live city, the joystick, the district offices, the project skytrain, the wallet panel, and the company workspace.
- The rule that Slabook, the business plan site, and Enterprise OS do not depend on the 3D world.
- No made-up partners, prices, or blockchain transactions. Previews stay labeled as previews.
- No secret keys in the website code. Keys stay on the server or in Todd’s accounts.

## Which engine, in plain words

Todd asked for Unity, and also mentioned Unreal. He also needs the city on phones and in a browser, and the picture quality of a modern game.

**Recommendation: keep building the city in the browser, on the Three.js world that is already live. Do not restart it in Unity or Unreal for this stage.**

Reasons:

- The city people can already open is this website. Rebuilding it in another engine throws away the districts, the offices, the walking controls, and the train that is already there.
- A phone browser cannot run a full Unreal or Unity desktop game. Unity’s web export is a large download and is weak on phones. Unreal’s web export is not a practical way to ship this city.
- The business apps must keep working if the city is down. They already live in their own projects. The city may link to them. They must not be built inside the game.

Unity or Unreal can still be a later **high-end desktop client** that talks to the same accounts and the same business services. That client is not the thing phones open.

### How close each path gets to Unreal pictures

Unreal Engine 5’s best look comes from two systems: Lumen (light that bounces in real time) and Nanite (huge detailed models). Neither exists in a phone browser.

| Path | How close | What it costs Todd |
|---|---|---|
| **This website, pushed as far as it honestly can** | A strong architectural visualization: real materials (metal, glass, concrete), image-based light, shadows, ambient occlusion, a little bloom, filmic color, and anti-aliasing. It will not match Lumen. Reflections come from the sky image, not a live mirror of every building. Fully see-through glass was tried and turned the night city white, so the carriages use reflective glass instead. The heaviest settings are opt-in so phones stay smooth. | No new game-server bill. The site stays on Vercel. |
| **Unreal Engine 5, streamed (Pixel Streaming)** | The closest pictures: real Lumen and Nanite. The game runs on a rented GPU machine and sends video to the browser. | A GPU server running whenever someone is in the city. That bill grows with every visitor. There is lag. Phones on a weak connection feel it first. The business apps must not move onto that server. |
| **Unity HDRP** | Desktop pictures can get close to Unreal, still short of Lumen. The web and phone builds cannot use that desktop pipeline. Unity URP is the one that can target phones, and its look is in the same class as a well-lit Three.js scene, not Unreal. | A second city to maintain, plus a Unity license plan if the team grows. The web city would still be needed for phones. |

**Staged way there**

1. **Now.** Browser city. Quality choices: Mobile, Low, Medium, High, Ultra, Cinematic. Phones start on Medium and drop lower if the frame rate falls. Ultra and Cinematic are choices, not the default. WebGL2 stays the renderer because the city’s ambient occlusion, sharpening, and bloom are built on it. WebGPU is the next graphics step for desktop machines that support it, with WebGL2 kept as the fallback. Switching the whole city to WebGPU today would turn off the effects that are already working.
2. **Next.** A round planet the city sits on, still in the browser, with the same transit system.
3. **Only if Todd wants the last 20% of picture quality and will pay for GPU time.** An Unreal desktop or Pixel Streaming client for presentations and a booth. The phone site stays the Three.js city. Same accounts. The stream is not the system of record for companies, cards, or money.

## What this first slice adds

Inside the current city, not a new engine:

- **Sky Line** — elevated, with stairs up to the platform.
- **Street Line** — ground level, amber trains.
- **Metro** — underground, with stairs down into a tunnel.

Trains run on a loop on their own. They speed up, brake, and open the doors at each stop. Stops are named for the districts: Genesis Plaza, City Hall, Flare Hub, Innovation, Capital, Marketplace, Legal, and the Developer studio. A visitor can walk to a platform, board when the doors are open, ride inside the carriage, hear the stop name, open a route map, skip to a chosen stop, or step off. The old project skytrain is still there.

The trains, rails, stairs, and tunnels are drawn for this project. They are not a downloaded train model. Signs say “Preview” because this is a fictional service.

The top bar has a graphics menu: Mobile, Low, Medium, High, Ultra, and Cinematic. A phone, or a computer with a weak graphics chip, starts on Medium and can drop lower if the picture stutters. Ultra and Cinematic are optional. They add softer shadows and the heavier lighting passes. They are not turned on by themselves.

## Roadmap after this slice

1. **Genesis foundation.** Keep the browser city. Finish the three lines. Then shape the ground into a planet without breaking the offices.
2. **Living city and transit.** More trains on the same lines, night running, and stations at headquarters and the VCA portal. People waiting on platforms.
3. **Enterprise.** Company records stay in their own service. The city opens that service in a panel or a normal web page. The city does not become the database.
4. **Blockchain.** Read-only Flare data first. Anything that moves value waits for Todd’s wallet and a written yes. Testnet before mainnet. No invented transactions.
5. **Commerce.** Slabook stays the card product. The city’s marketplace may link to it. It does not copy its database into the game.
6. **Expansion.** More districts on the same three lines, then more lines. A desktop Unreal or Unity client only after the browser city is the one Todd is willing to show.
7. **Hardening.** Accounts, backups, rate limits, and a security review before any public claim of verification, filing, or payment.

## Accounts and decisions Todd still needs to make

These are not in the website code. Blank means “the feature stays off,” which is safe.

| Item | Why |
|---|---|
| Vercel team login | To open preview links. The live site is already connected. Previews are not the live site. |
| WalletConnect / Reown project id | Only if the in-world wallet button should list more wallets. Injected wallets can still be used when this is blank. |
| Google sign-in (Firebase), already used by the city | Keep the existing project. Do not paste its keys into chat. |
| Server key for the Flare read-only gateway | Only if Todd wants the infrastructure panel to answer live queries. |
| Gemini key, on the server only | Only for the in-world AI helpers. |
| Stripe, GitHub, and the VCA API keys | Optional. Leave blank until that feature is real. |
| A Unity seat or an Unreal seat, and a GPU host | Only if Todd later chooses a desktop or streamed client. Not required for the phone site. |
| A decision | Confirm the browser city is the one phones use, and that Unreal is a later presentation client rather than a replacement. |

## What not to do

- Do not merge this branch into the live site until Todd has looked at the preview.
- Do not put company filings, card vaults, or payment secrets inside the 3D world.
- Do not describe preview trains, preview offices, or testnet tokens as live services.
