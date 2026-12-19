# Dustshift • Mars Reclamation

A first-person 3D cleanup and outpost simulation set in a fictional part of Jezero Crater. The map spans 96 × 96 metres, divided into 821 hexagonal tiles across 16 survey sectors. Each of its 147,456 samples weighs 50 grams. Uncover basalt, iron sand, silica and water ice to fund an outpost.

## Start playing

Open **dist/Dustshift.html** in a WebGL 2 browser. All graphics, fonts, sound synthesis and game code are included. No account, package installation or network access is needed for solo play. On a Mac, open the file in Chrome or Safari and start with Balanced graphics. Low turns off dynamic shadows and renders at lower resolution.

Select **Start expedition**, hold **F** and walk forward. Sweep fresh red ground until you have at least 5 kg. Press **M**, select **Base camp** and press **E**. The first shipment bonus covers your first tool upgrade. Press **U** to unlock the Twin cyclone. Aim down and move your brush sideways to clear missed spots.

To try late-game gear immediately, choose **Creative mode** from the main menu. Press **V** to drive. Press **B** to place your first machine. Green pads are valid. Red pads mean you need more space.

## Read the hex grid

Each nearby hex shows its own cleanup percentage. White means untouched, amber shows partial progress and a mint check marks 100%. The Hex badge beside the map icon follows the centre of your brush. Wider tools can clean multiple hexes in the same pass. Small bright dots highlight the last few uncollected patches as you approach 100%.

Press **M** or tap the **Hex** badge. **Nearby** shows percentages around you. **All hexes** shows the full crater and how many tiles are complete. Hover over a tile to see how many patches remain. **Sectors** keeps the original sector view and completion bonuses.

Tile progress is recalculated from the stored ground samples, including those cleared by rovers, skimmers and other pilots. Partial hexes at the edge count only the samples inside the crater. Existing saves work when the game opens in the same browser profile at the same location.

## Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move and look | WASD and mouse or arrow keys |
| Collect | Hold left click or F |
| Sprint and jump | Shift and Space |
| Sell | E within 5 m of a depot, or anywhere with Auto freight |
| Scan for ice | R |
| Toggle extra light | L |
| Open the survey map | M, then select a station to travel or click to mark a waypoint |
| Buy tools and research | U |
| Switch unlocked tools | 1 through 5 |
| Place a structure | B, choose a unit, aim at open ground, then click or press F |
| Cancel construction | B or right-click |
| Enter or leave vehicle | V after vehicle research |
| Drive and steer | W/S and A/D. Turn the camera to change direction |
| Read the field manual | H |
| Pause or resume | P or Escape |

If mouse capture is unavailable, drag to look or use the arrow keys. On touchscreens use the left stick, drag the scene to look and hold the orange wind button to sweep. The credit symbol sells cargo. The Hex badge opens the map. Landscape gives more room to steer.

## Restore the crater

- Fulfil eight cumulative shipping orders. Each completely cleared sector also pays 650 CR.
- The workshop sells five handheld tool tiers, suit and cargo upgrades, automated shipping, drone mapping and two rover tiers. The Atlas replaces the Nomad when researched. Empty oversized cargo before switching to a smaller tank.
- The base supplies 2 MW. Solar arrays add 4 MW each. Skimmers find remaining dust and sell it without supervision. Extra drop stations double as fast travel targets.
- Install a kiln and glass works to connect conveyor lines automatically. Construction lets you switch between instant raw sales, kiln processing at 1.5× value after 2 seconds and glass at 2× after 4 seconds. Paid-out shipments count towards contracts.
- Survey 12 kg of ice per biosphere and supply power for each. Restore at least 80% of the ground and build three biospheres to win. Play on for 100% clearance. Robots can reach small gaps beneath structures.
- The light changes over a ten-minute cycle. Settings can hold daylight, reduce motion and adjust graphics, volume or look sensitivity.

## Saves

Expedition and Creative use separate local browser saves. Progress saves automatically every five seconds and when menus open. Keep the HTML file at the same location and use the same browser profile. Moving the file or clearing browser storage can hide or remove the save. Some private browsing and file preview environments disable storage. The pause menu has a confirmed restart action for the current solo save.

## Optional co-op on a trusted local network

The included **crew.cjs** is bundled with its runtime dependency. The host needs Node.js 20 or newer. Other players only need a browser.

1. Extract the ZIP. In Terminal, open the extracted folder containing this README and run the command below.

   ```sh
   node crew.cjs
   ```

2. On the host, open [localhost](http://localhost:4173), select **Co-op**, then **Join this host**.
3. Other players on the same Wi-Fi or LAN open the LAN address printed in Terminal and select the same options. If address discovery is restricted, use the host's local IPv4 address and port 4173. Use the served page on all devices. A double-clicked HTML file is for solo play.
4. Stop the host with Control+C. The host saves the shared world to **crew-save.json** in the working folder. To start a different world, stop the host and move that save to a backup folder.

The server supports one crew of up to 16 connected browsers. The team shares terrain, purchases, buildings, income and objectives. Each pilot has a separate tank. Disconnecting ships that tank. The world runs while players are connected, even when one opens a menu. The LAN server has no account system or public matchmaking. Anyone who can reach it can join and spend shared credits. Use it only on a trusted network and keep it off the public internet.

## Rebuild and test

Node.js 20 or newer and npm are required for development. From the unzipped project directory run the following commands.

```sh
npm ci
npm run build
npm test
npm run test:crew
```

The simulation test checks tile coverage, edge percentages, shared patch removal, payouts, saves, power limits, research, travel, full automation and mission completion. The host test uses a temporary world on port 43129 and checks the 16-connection limit with local WebSocket clients.

| File | Purpose |
| --- | --- |
| src/sim.js | Shared terrain grid, tools, machinery, prices and progression |
| src/game.js | Controls, interface, map, persistence and network client |
| src/hex.js, src/hex-view.js | Tile geometry, counts, world labels and outlines |
| src/terrain.js | Terrain materials, scan effect, sky and lighting |
| src/models.js | Original procedural models |
| src/view.js | First-person and chase cameras, buildings, dust and vehicles |
| src/crew.js | Optional LAN host |
| src/sound.js | Synthesized sound effects |
| src/game.html, src/style.css, src/icons.js | Game shell, typography and interface |
| build.mjs | Bundles the standalone game and co-op host |

The game uses Three.js, ws, Space Grotesk, Exo 2, Barlow Condensed and DM Mono. Third-party license notices are in **licenses/**. All terrain, machines, HUD graphics and effects are generated by the project. The map is an artistic interpretation of Mars.
