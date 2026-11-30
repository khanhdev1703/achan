# Student welcome banner images

Generated with the built-in image_gen tool, using the user's original image in `apps/web/src/assets/student-welcome.png` as the visual reference. Text and buttons remain HTML.

## Final assets

- `apps/web/src/assets/student-welcome-desktop-v2.webp`: desktop/tablet art, 2172 × 724. Important scene content stays in the central horizontal band. The banner uses object-position right 60% to retain the complete stupa in its shallow viewport.
- `apps/web/src/assets/student-welcome-mobile-v2.webp`: mobile art, 1448 × 1086, composed separately with copy space above and the stupa at the lower right.

Generated PNG masters were preserved under the Codex generated_images directory; project assets are WebP encodings of those masters without resizing or cropping.

## Desktop generation prompt

```text
Use case: ads-marketing.
Asset type: production background bitmap for the Achan Lao-learning web app welcome banner.
Input image 1 is the user's visual reference for scene, golden Pha That Luang stupa, white/yellow frangipani flowers, blue sky and polished sunny illustration style. Recompose this scene into an ULTRAWIDE HORIZONTAL PANORAMIC BACKGROUND, ideally 3072 x 512 pixels, aspect ratio 6:1. It must be composed for a very shallow web banner, not a tall travel poster.
The left 55 percent must be naturally rich medium/deep blue sky, quiet and spacious for white HTML greeting text and a button to be added separately, with subtle sky texture and continuous color transition into the scenic right half. Put a detailed but compact golden Pha That Luang stupa and a low lush tropical foreground within the right 35 percent, whole central spire and architectural base visible, with at least 8 percent top/bottom safe clearance. Frangipani branch with a few white flowers enters the far upper-right corner, kept small enough not to hide the monument. A few soft white clouds only toward the right, clear silhouettes, no buildings or bright clouds behind left-side copy area. Preserve the sunny golden, vivid blue, green, white palette and the reference's clean detailed stylized travel illustration.
IMPORTANT: All recognizable architecture, spire and flowers must remain completely inside the central shallow horizontal band of the image so nothing important is lost at the final 6:1 website crop. If output aspect ratio is constrained to 3:1, reserve the outer top and bottom quarters as empty blue sky/soft background and keep all architecture/flowers within the middle 44 percent of height. No text, letters, watermarks, logos, buttons, UI frames, borders, or rounded corners. Make one seamless full-bleed image; no split panels, no obvious flat-color rectangle or hard gradient seam.
```

## Desktop final composition edit prompt

The preceding generated desktop image was the edit target.

```text
Use case: precise-object-edit.
Input image 1 is the edit target, a 2172x724 landscape background. Keep its blue-sky palette, detailed golden Lao stupa style and white frangipani flowers, but CHANGE THE COMPOSITION for a shallow banner. Keep the output a 3:1 landscape image.
MANDATORY CHANGE: shrink the ENTIRE architectural/trees/flowers cluster vertically and spatially so EVERY recognizable scenic object fits inside the horizontal safe strip from y=205 to y=515 on this 724px-tall canvas. Place the main golden stupa toward x=1750. Its spire tip MUST be around y=215, and its base/foreground MUST end around y=505. The complete temple must be visibly smaller than in the edit target, while keeping natural proportions, not squashing it. Keep all buildings, trees and low foreground in this same band. Make the frangipani branch and flowers smaller too, placed at x=2010..2172 and y=210..320, not at the actual top edge. Entire top 28% and entire bottom 28% must be ONLY blue sky, no scenic subjects there. This is intentional: a website will show just the central safe strip as a panoramic 6:1 crop. The crop must show the entire main spire, temple base, foliage, and flowers.
Keep left 58% quiet medium/deep natural blue sky suitable for white text. Near the lower boundary y=505, foliage may fade softly into blue, with no sharp horizontal shoreline. Bright sunny detailed polished illustration, coherent shadows, no text, logos, UI, watermark or borders. This change to scale and placement is essential; do not reproduce the previous tall temple composition.
```

## Mobile generation prompt

```text
Use case: ads-marketing.
Asset type: production MOBILE welcome-banner background bitmap for the Achan Lao-learning app, 1024 x 768 pixels, landscape aspect ratio 4:3.
Input image 1 is the user's scene/style reference: golden Pha That Luang stupa, vivid blue sky, white/yellow frangipani flowers, green tropical trees, sunny detailed polished travel illustration. Generate a new MOBILE composition of that same scene, not a crop of the reference.
Keep the upper-left 75 percent of width and upper 60 percent of height mostly quiet medium/deep blue sky with natural subtle texture. White HTML greeting, two short lines and a small button will be overlaid starting at x6%, y10% and ending around x77%, y70%; do not render any text or UI. Place a compact whole golden Pha That Luang architectural cluster in the LOWER RIGHT: main spire starting near y48%, base ending near y94%, with x55% to x94% safe placement, surrounded by a low green tropical foreground at bottom. Keep the entire spire and base visible and well inside the edges. A small frangipani branch enters the extreme upper-right, limited to x85%-100%, y0%-27%, keeping the copy region clean. A few clouds near the lower-right scenic area only. Compose the empty blue sky naturally into the scenery; retain scenic detail and vivid gold/green without requiring a dark CSS veil. Keep left-side sky dark enough for clear white text. No people, no text, no watermark, no letters, no logos, no buttons, no frames, no rounded corners. One seamless full-bleed image.
```

