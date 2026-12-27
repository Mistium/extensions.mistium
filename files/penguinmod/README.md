# PenguinMod extensions, working everywhere

PenguinMod bundles these extensions into its own VM, so they can't be loaded anywhere else. These are ports that
run as normal unsandboxed custom extensions in MistWarp, TurboWarp and PenguinMod itself.

- Each keeps PenguinMod's extension ID, block opcodes, arguments and menus, so PenguinMod projects keep working.
  Load the port **before** opening a PenguinMod project that uses it: other editors refuse unknown extension IDs.
- Ported from [PenguinMod-Vm](https://github.com/PenguinMod/PenguinMod-Vm) at commit `b57dd37` (2026-12-25).
  PenguinMod-Vm is MPL-2.0 and so is every port. Mistium only made the ports: the table below and each file's
  header name the people who made the extension and link its source.
- Features that only exist inside PenguinMod's VM (custom block shapes, custom value types saved in variables,
  compiled-only blocks, sprite stretch, PenguinMod's renderer settings) are rebuilt where possible and otherwise do
  nothing. Each file marks these with `PenguinMod-only:` comments.
- PenguinMod converts each input to the type its block declares (`"3px"` in a number input becomes `0`) before running
  the block. Other editors don't, so every port does it itself in `matchPenguinModInputs`.
- Large libraries (three.js, cannon-es, matter-js, math.js, pathfinding) load from jsDelivr on first use.

## Load order

Some extensions build on others, like in PenguinMod. Load these first:

| Extension | Needs |
| --- | --- |
| Targets, Scope, Pointers, Assets, XML (jwXML) | Arrays |
| Psychic | Vector, Arrays, Targets |
| 3D VR, 3D Physics | 3D |

## Ports and who made them

Names come from PenguinMod's own extension list, its credits and the commit history of each extension.

| File | ID | From | Made by | Credits |
| --- | --- | --- | --- | --- |
| 3D.js | jg3d | jg_3d | JeremyGamer13, FreshPenguin112, Ianyourgod | three.js |
| 3D Physics.js | fr3d | fr_3d | FreshPenguin112, RedMan13 | cannon-es |
| 3D VR.js | jg3dVr | jg_3dVr | JeremyGamer13, FreshPenguin112 | three.js, twoerner94 (quaternion-to-euler) |
| Animation.js | jgAnimation | jg_animation | JeremyGamer13 |  |
| Arrays.js | jwArray | jwArray | jwklong | SharkPool (for each code) |
| Assets.js | jwStorage | jwStorage | jwklong |  |
| Camera.js | pmCamera | pm_camera | RedMan13, JeremyGamer13 | inspired by DT-is-not-available |
| Censorship.js | profanityAPI | theshovel_profanity | TheShovel |  |
| Christmas.js | jgChristmas | jg_christmas | JeremyGamer13 |  |
| Clone Communication.js | jgClones | jg_clones | JeremyGamer13 |  |
| Color.js | jwColor | jwColor | jwklong |  |
| Colors.js | colors | gsa_colorUtilBlocks | RedMan13 |  |
| Controls Expansion.js | pmControlsExpansion | pm_controlsExpansion | JeremyGamer13, jwklong | CubesterYT (new thread blocks) |
| Dates.js | jwDate | jwDate | jwklong |  |
| Debugging.js | jgDebugging | jg_debugging | JeremyGamer13 |  |
| Easy Save.js | jgEasySave | jg_easySave | JeremyGamer13 |  |
| Encrypt.js | jwEncrypt | jw_encrypt | jwklong |  |
| Events Expansion.js | pmEventsExpansion | pm_eventsExpansion | Ianyourgod, JeremyGamer13, SharkPool | LilyMakesThings (some blocks) |
| Files (legacy).js | jgFiles | jg_files | FreshPenguin112, JeremyGamer13, RedMan13 |  |
| HTML Canvas.js | newCanvas | gsa_canvas | RedMan13 |  |
| HTML Canvas (old).js | canvas | gsa_canvas_old | RedMan13 |  |
| IFrame.js | jgIframe | jg_iframe | JeremyGamer13, RedMan13 |  |
| Infinity.js | jwNum | jwNum | jwklong | Naruyoko (ExpantaNum.js) |
| Integers.js | jwInt | jwInt | jwklong |  |
| Interfaces.js | jgInterfaces | jg_interfaces | JeremyGamer13 | silvxrcat |
| JavaScript.js | jgJavascript | jg_javascript | JeremyGamer13 |  |
| JSON.js | jgJSON | jg_json | RedMan13, JeremyGamer13 |  |
| Labels.js | jwProto | jw_proto | RedMan13, jwklong, JeremyGamer13 |  |
| Lambda.js | jwLambda | jwLambda | jwklong |  |
| Math.js | blockly2math | blockly-2 | jwklong, RedMan13 |  |
| Motion Expansion.js | pmMotionExpansion | pm_motionExpansion | JeremyGamer13 | NexusKitten (most blocks, from More Motion) |
| Multiple Timers.js | jgTimers | jg_timers | JeremyGamer13 |  |
| Odd Messages.js | oddMessage | silvxrcat_oddmessages | silvxrcat |  |
| Operators Expansion.js | pmOperatorsExpansion | pm_operatorsExpansion | JeremyGamer13, SharkPool, RedMan13 | math.js |
| Packager Applications.js | jgPackagerApplications | jg_packagerApplications | JeremyGamer13 | CubesterYT |
| Pathfinding.js | jgPathfinding | jg_pathfinding | JeremyGamer13 | PathFinding.js by qiao |
| perlin.js | iygPerlin | iyg_perlin_noise | Ianyourgod | noise code from p5.js, mersenne-twister, simplex-noise by Jonas Wagner |
| Permissions.js | JgPermissionBlocks | jg_permissions | JeremyGamer13 |  |
| Pointers.js | jwPointer | jwPointer | jwklong |  |
| postLit.js | jwPostLit | jw_postlit (the postLit service is offline) | jwklong |  |
| Prism.js | jgPrism | jg_prism | JeremyGamer13, RedMan13 | BeatGammit (deflate and inflate), cs2627883 (Numerical Encoding) |
| Psychic.js | jwPsychic | jwPsychic | jwklong | matter-js |
| Reflex.js | jwReflex | jw_reflex | jwklong |  |
| Runtime.js | jgRuntime | jg_runtime | JeremyGamer13, RedMan13, SharkPool | TheShovel (ShovelUtils), showierdata9978 (GameUtils), growingwiththeweb.com (FPS counter) |
| Scope.js | jwScope | jwScope | jwklong |  |
| Scratch Auth.js | jgScratchAuthenticate | jg_scratchAuth | JeremyGamer13 |  |
| Scripts.js | jgScripts | jg_scripts | SharkPool, JeremyGamer13, jwklong |  |
| Sensing Expansion.js | pmSensingExpansion | pm_sensingExpansion | JeremyGamer13, Ianyourgod | SharkPool (some blocks) |
| Shaders.js | jgShaders | jg_shaders (unfinished in PenguinMod too) | JeremyGamer13 |  |
| Sound Systems.js | jgExtendedAudio | jg_audio | JeremyGamer13 |  |
| Storage.js | jgStorage | jg_storage | JeremyGamer13, jwklong |  |
| Structs.js | jwStructs | jw_structs | Ianyourgod |  |
| Tailgating.js | jgTailgating | jg_tailgating | JeremyGamer13 |  |
| Targets.js | jwTargets | jwTargets | jwklong |  |
| Temporary Variables.js | tempVars | gsa_tempVars | RedMan13, JeremyGamer13 |  |
| Test Extension.js | jgDev | jg_dev | JeremyGamer13, RedMan13 | LilyMakesThings, CubesterYT, TheShovel |
| Tweening.js | jgTween | jg_tween | JeremyGamer13, SharkPool | easings.net, Arrow, GarboMuffin |
| Unite.js | jwUnite | jw_unite | jwklong, RedMan13, JeremyGamer13, Ianyourgod, FreshPenguin112 |  |
| Vector.js | jwVector | jwVector | jwklong, DogeisCut |  |
| Virtual Reality.js | jgVr | jg_vr | JeremyGamer13 | twoerner94 (quaternion-to-euler) |
| Website Requests.js | jgWebsiteRequests | jg_websiteRequests | JeremyGamer13 |  |
| XML.js | jwXml | jw_xml | jwklong |  |
| XML (jwXML).js | jwXML | jwXML | jwklong | fast-xml-parser by NaturalIntelligence |

## Not ported

- Already usable outside PenguinMod, from the TurboWarp gallery or their authors' sites: Camera controls
  (dt_cameracontrols), Gamepad, Clipping & Blending, Canvas Effects, Color Picker, Custom Styles, LZ Compress,
  Temporary Variables (lily_tempVars2), Lily's Toolbox, Animated Text, SharkPool's JavaScript V2 and Printing.
- Inline Blocks (pm_inlineblocks): it only unlocks a PenguinMod core block, which would need editor and VM changes.
- gsa_objectVars: PenguinMod never registers it; it's an unused copy of the old HTML Canvas.
- Empty, test or joke extensions: gameutils, jg_nineslices, TEST_EXTENSION, jg_bestextensioin, jg_doodoo and
  jwKylomask (its blocks change random things in the project).
