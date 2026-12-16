# 美术生成提示词 / Art generation prompts

游戏里的八张美术素材由 ImageGen 生成。这里保存了提示词和图集的制作说明。

ImageGen generated eight illustrations and atlases for MAW. This archive contains their prompts and production notes.

新版标题画、角色头像、关卡缩略图和界面图标使用[像素绘制脚本](../tools/title-art.cjs)。下方的「事件视界」保留为封面。

The [pixel art script](../tools/title-art.cjs) draws the current title screen, character portraits, stage previews and interface icons. Event Horizon remains the cover illustration.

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

**三系星图 / Skill path atlas**

[三系插画 / Path illustrations](../assets/path-atlas.webp) · 720 × 720 WebP

> Use case: stylized-concept
>
> Asset type: a SINGLE square Web game texture atlas painted edge to edge. This one square canvas contains three seamlessly stacked 3:1 panoramic bands of exactly equal height. The top band occupies the top third, the middle band the middle third and the bottom band the bottom third. Exact horizontal cuts. Absolutely no frames, no margins, no gutters, no separator lines. The game engine uses background position to show one band at a time.
>
> Art direction: Gorgeous original dark, dramatic, painterly sci-fi game key art set in deep outer space. Collectible ability art with a strong graphic silhouette, very crisp, dynamically lit, bold and legible when reduced to 280 pixels across. Velvet midnight indigo and near-black shadows with brilliant glimmering rim light, energized space dust, a scattering of jagged asteroid silhouettes in parallax. Cinematic, polished, tangible fantasy astrophysics. No world horizon. Let each band have its own unmistakable color, energy and composition. The main luminous subject must be clearly centered in BOTH dimensions of each strip, surrounded by plenty of near-black space toward the far ends of the banner. Do not place the main subject near a horizontal cut.
>
> Top third STORM: an electric cyan-blue crackling spherical storm star, a tiny dark cobalt core caught in an explosive corona with several thick, angular, branching cyan and white lightning forks streaming horizontally to left and right, illuminating levitating shattered rocks in a deep cobalt nebula. Explosive chaotic zigzags. No rings.
>
> Middle third TIDE: a gigantic spiraling emerald-and-seafoam gravitational whirlpool, a fully black central vortex viewed from slightly above, two broad curling waves of turquoise nebula plasma and sparkling sea foam get swallowed by its pitch-black maw, creating a powerful hypnotic circular motion. Rich bottle-green shadows. Distinct from top.
>
> Bottom third DRIFT: a single blazing sharp obsidian comet with a brilliant golden-orange nose at the exact center of this lower band, racing diagonally from bottom left toward upper right through a field of streaking copper meteors. Long twin ribbons of orange-gold flame trail left, multiple narrow diagonal star trails and hot embers give a strong impression of soaring speed. Fiery amber, warm honey, deep burgundy shadows.
>
> ZERO lettering, zero words, no icons, no symbols, no UI, no labels, no text, no watermarks, no characters. Keep the entire canvas square, three horizontal strips stacked vertically, exactly three equally sized full-bleed strips.

**星域图集 / Sector atlas** · [sectors.webp](../assets/sectors.webp)

制作说明。整张图按两列三行排布，每格宽高比为 2∶1。上排是琥珀色的陨石矿区和蓝色的锈海舰坟，中排是紫色的双星潮汐和红色的赤焰巢穴，下排是青绿色的镜光裂谷和金色日蚀下的黑市。图中不含文字或界面元素，游戏按区域裁切，在选路牌和战场背景中复用。

Production notes. The atlas contains six borderless 2∶1 panoramas in two columns and three rows. The top row pairs an amber asteroid mine with a blue ship graveyard. The middle row shows violet twin gravity wells and a crimson nest. The bottom row pairs a teal prism rift with a market under a golden eclipse. The game crops the same text-free artwork for route cards and sector skies.
