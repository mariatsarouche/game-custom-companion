# Asset licenses

Every image, sound and text in the app is original or used under a licence that allows it.
No third-party trademarks, no copyrighted music, no Kiro artwork.

## Sounds
| File | Origin | Author | Licence | Changes | Date |
|---|---|---|---|---|---|
| src/packs/character/coven/snd/tier1.mp3 | "Ghost", https://opengameart.org/content/ghost | Ogrebane | CC0 1.0 | converted from WAV to MP3, mono, volume lowered to 70% | 2026-11-26 |
| src/packs/character/coven/snd/tier2.mp3 | "Ghostly Cackle Laugh 1", https://opengameart.org/content/ghostly-cackle-laugh-1 | Nocturnal_Vanguard (AuraVoice) | CC0 1.0 | converted from OGG to MP3, mono | 2026-11-26 |
| src/packs/character/prism/snd/tier1.mp3 | "Wind Chimes" (wind_chimes_loop_1.ogg), https://opengameart.org/content/wind-chimes | pmiller | CC0 1.0 | first 3 s cut, fade in and out, loudness normalised, OGG to MP3; for the Prism pack, not used yet | 2026-12-02 |
| src/packs/character/prism/snd/tier2.mp3 | "Wind Chimes" (wind_chimes_loop_3.ogg), https://opengameart.org/content/wind-chimes | pmiller | CC0 1.0 | first 3 s cut, fade in and out, loudness normalised, OGG to MP3; for the Prism pack, not used yet | 2026-12-02 |
| src/packs/character/xmas/snd/tier1.mp3 | "Twin Bells.mp3", https://freesound.org/people/Streetpoptunez/sounds/653752/ | Streetpoptunez | CC0 1.0 | renamed only; for the Xmas pack, not used yet | 2026-12-02 |
| src/packs/character/xmas/snd/tier2.mp3 | "Christmas Bells 1", https://freesound.org/people/Cloud-10/sounds/536251/ | Cloud-10 | CC0 1.0 | leading silence removed, first 3 s, fade out; for the Xmas pack, not used yet | 2026-12-02 |


## Images
| File | Origin | Author | Licence | Changes | Date |
|---|---|---|---|---|---|

## Ghost and drawings
| File | Origin | Author | Licence | Changes | Date |
|---|---|---|---|---|---|
| docs/art/ghost.svg | drawn by me in Inkscape | Maria Tsarouchi | original, MIT with the repo | none | 2026-11-25 |
| src/ui/ghost/ghost.svg | Own drawing, Inkscape | Maria Tsarouchi | original, MIT with the repo | Saved as plain SVG | 2026-11-26 |
| public/favicon.svg | Simplified from the ghost drawing, drafted with Kiro | Maria Tsarouchi | original, MIT with the repo | Draft by Kiro, copied unchanged | 2026-11-26 |
| src/packs/character/coven/accessory.svg | Own design (witch hat), hand-drawn in Inkscape; replaces the placeholder hat | Maria Tsarouchi | original, MIT with the repo | Optimized SVG, Inkscape comment removed | 2026-11-30 |
| docs/art/coven-hat.svg | Own drawing (Coven witch hat, editable master), hand-drawn in Inkscape | Maria Tsarouchi | original, MIT with the repo | none | 2026-11-30 |
| docs/art/xmas-hat.svg | Own drawing (Christmas hat, editable master), hand-drawn in Inkscape | Maria Tsarouchi | original, MIT with the repo | none | 2026-11-30 |
| src/adapters/desktop/ghost-icon-256.png | Own work, derived from src/ui/ghost/ghost.svg: the plain ghost (no hat, its own colours), centred on a square transparent canvas, rendered at 256 x 256 with resvg (npx @resvg/resvg-js-cli, dev-time only, not a dependency). Desktop notification icon | Maria Tsarouchi | original, MIT with the repo | rendered to PNG; viewBox cropped to the drawing and made square | 2026-12-01 |
| desktop/build/icon.png | Own work, derived from src/ui/ghost/ghost.svg: the same render at 512 x 512, for the Task 5 .deb icon | Maria Tsarouchi | original, MIT with the repo | rendered to PNG; viewBox cropped to the drawing and made square | 2026-12-01 |
| docs/art/xmas-hat-accessory.svg | Own drawing (Christmas hat only, editable copy), hand-drawn in Inkscape | Maria Tsarouchi | original, MIT with the repo | Inkscape comment and xml:space attribute removed | 2026-11-30 |
| src/packs/character/xmas/accessory.svg | Copy of docs/art/xmas-hat-accessory.svg (own Christmas hat) | Maria Tsarouchi | original, MIT with the repo | none; for the Xmas pack, not used yet | 2026-12-02 |

## Lines (notification text)
| Pool | Origin | Written by | Review | Date |
|---|---|---|---|---|
| coven tier1 and tier2 (20 lines) | Drafted with Kiro in Kiro Web | Kiro, chosen and edited by Maria Tsarouchi | Read by the author | 2026-11-26 |

## Code and libraries
Third-party packages keep their own licences (see package.json and the lock file).
