# 美术生成提示词 / Art generation prompts

游戏里的六张美术素材由 ImageGen 生成。这里保存了提示词和新增图集的制作说明。

ImageGen generated the six art assets. This archive includes the original prompts and production notes for the second fleet sheet.

**事件视界 / Event Horizon**

> Stylized-concept game key art, full-bleed 16:9 cinematic landscape, for the main menu of MAW. A colossal newborn black hole centered at 73% across and 45% down the frame. Obsidian shadow surrounded by a brilliant thin photon ring, a broad tilted accretion disk sweeping from lower left to upper right, luminous streams of molten gold, copper and ivory wrapping above the dark center through gravitational lensing. Tiny fractured asteroid silhouettes give scale. The left 40% is almost empty midnight indigo starfield for a menu overlay. Rich fine-grained astrophotographic detail, deep blacks, hints of violet interstellar dust, restrained bloom, sophisticated science-fiction game cover. No typography, no logo, no borders, no interface.

**白矮星 / White Dwarf**

> Stylized-concept boss encounter key art for the same dark cosmic survival game. Wide cinematic portrait of the White Dwarf, a compact blinding ivory-white stellar core with a cracked, dark metallic corona, ragged magnetic field lines and streams of pale cyan and violet plasma. The star is on the right third, the left third falls into quiet near-black indigo space for a game alert. Tangible debris, hard-edged rim light, fine astrophotographic grain, ominous and immense. Wide landscape, no lettering, no logo, no interface, no humans.

**舰队图集 / Fleet sprite sheet**

> Stylized-concept production sprite atlas for MAW, a premium dark space game. True transparent RGBA background, nine separate isolated objects, exactly three rows and three columns on a square image. Equal tile sizes, each object centered in its own cell, at least 15% transparent padding on each side, nothing touches adjacent tiles. Orthographic top-down, all spacecraft point directly RIGHT. Strong readable angular silhouettes, beveled metallic hull plates, luminous cores, subtle rim light, elegant detailed hard-surface voxel-free sci-fi game art that reads when small. Row 1 left to right: rough faceted warm-grey asteroid with amber mineral seams; cobalt and cyan triangular interceptor; emerald green curved-wing insect swarm drone. Row 2: lavender crystalline splitter with two interlocked diamonds; magenta spherical spitter gunship with a clear right-facing barrel; burnt orange hexagonal armored bulwark with heavy segmented plates. Row 3: crimson swept spearhead charger; pale violet spectral wraith with a wispy short tail; regal large golden-copper Pulsar Knight boss, six black armored radial blades around a bright red solar reactor and a pale bronze gyro ring. Consistent three-quarter lighting from upper left, crisp separate assets, transparent between all objects, no background plane, no captions, no lettering, no grid lines, no drop shadows.

**深渊舰队 / Abyss fleet sprite sheet**

生成要点（摘要） / Generation brief (summary)

> Use fleet.webp as a reference for an original transparent 3 × 2 atlas of top-down sprites facing right. Keep the silhouettes readable at small sizes, with worn metallic armor and glowing cores. Top row from left to right — brass Anchor, crimson Volatile with six points, jade Courier. Bottom row — acid-green crescent Leech, cyan crystalline Mirror, and a white and ice-blue mechanical White Dwarf with six radial fins. Leave space around every silhouette.

每格居中裁切到 256 × 256 像素，输出为 [abyss-fleet.webp](../assets/abyss-fleet.webp)。Each sprite is centered in a 256 × 256 cell in the WebP atlas.

**碎月战场 / Fractured Moon battlefield**

> Stylized-concept landscape background plate for active gameplay in a premium cosmic survival game, broad 16:10 composition. Seen from orbit: a fragmented dark-indigo moon with a narrow warm copper crescent breaking apart along the far upper-right edge, a few distant small rocky fragments, a thin sweeping filament of muted violet, cobalt and teal nebular dust below and left. Fine, painterly astronomical detail, subtle stars, layered depth and quiet vastness. Leave the central fifty percent spacious and very dark navy so small luminous game pieces stay legible there. The moon occupies about a fifth of the width, with a visible textured shadow hemisphere, asymmetrical composition. Black-violet and cool navy dominate, very restrained copper highlights. No central black hole, no ships, no bright explosions, no typography, no interface.

**八星核立绘 / Eight core portraits**

> Stylized-concept roster atlas for MAW, a cosmic survival game. Genuine transparent RGBA background. Exactly EIGHT distinct selectable stellar entities in a uniform FOUR column by TWO row landscape grid, each centered well inside its cell with empty transparent margins. Individual jewel-like astrophotographic game portraits, dynamic accretion light, deep colored shadow cores, hard luminous edges and a highly distinctive silhouette readable at icon size. Top row left to right: 1 amber-black singularity with a wide thin horizontal gold accretion disk, 2 brilliant cyan pulsar with two vertical blue jets, 3 violet quasar with a tilted lavender disk and purple jet, 4 turquoise wormhole portal, hollow dark ring with a twisted teal Einstein ring. Bottom row left to right: 5 emerald magnetar with sweeping paired magnetic loops, 6 binary system of two equally prominent small stars, copper and cool blue orbiting each other with luminous intertwined trails, 7 white hole exploding outward as warm ivory plasma from a brilliant white center, 8 dense red-orange neutron star with a dark iron crust, incandescent fault lines and a bright red rim. All objects are stellar phenomena, not spaceships or characters with faces. No stars outside the objects, no fixed frames, no text or symbols, no UI or labels, no backdrop, no floor. Consistent cinematic lighting, nuanced material detail, space around every portrait for a clean sprite extraction.
