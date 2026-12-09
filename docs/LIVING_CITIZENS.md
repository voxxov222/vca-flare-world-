# Genesis Living Citizens

## In-world controls
Create a worker in Business Headquarters > Agent Bot Foundry. Select its Citizen Studio to set its workplace, personality, routine, responsibilities and optional founder notes. Return to the city to see a named physical avatar walking between its district, plaza break location and off-duty area. Click a worker or press E within 3.5 units to open its task station. The day/dusk/night setting changes the simulated clock; each real second advances two simulated minutes.

## Persistence and real execution
Profiles and founder notes use the existing workspace save mechanism. Agent notes are manually entered, not autonomous long-term memory. Notes are included in one Gemini request only with opt-in; no sensitive information should be stored. Real tasks are user-triggered; optional Flare context uses existing read-only RPC infrastructure. The simulation does not incur AI costs by itself, issue payments, create companies or execute transactions. Citizen movement is local to each browser, not replicated to other players. Workplaces and off-duty locations are outdoor waypoints, not enterable offices or homes. No third-party noncommercial assets or code are included.

## Validation
Run the repository build and typecheck, movement and citizen tests. In a browser create and edit a bot, walk up to it and press E, click it, change time modes and workplace, test reload, send an explicitly authorized task with and without notes, verify no AI requests during ordinary city activity, and check low graphics mode and blocked navigation. The production build and visual tests have not been completed in this development session.
