# Album Rating Story Maker: Build Guide

This file is the project plan. Follow the build order below, one step at a time, and check in with the user after each step. Ask before deviating from the decisions listed here.

## Status (December 2026)

All nine build steps are done and live at https://gradientmap.github.io/mymusicjourney/ (repo `gradientmap/mymusicjourney`; the GitHub account was renamed from thatsnowymusic, and Vite's `base` is unchanged). Work now comes as individual requests from the user. Keep the decisions below unless the user changes them.

The user asked for these additions after the plan. They are intended, not deviations:

- **Fonts:** six, not three. Inter (clean), Grenze Gotisch with Grenze for small text (blackletter niche) and Pixelify Sans (pixel style) were added.
- **Rating:** a "Show rating on the story" toggle hides the bar and score (the file name then drops the score). The bar colour has three modes: Text colour (default, white/black like the text), Album (best-contrast palette colour, the original behaviour) and Custom.
- **Cover:** a Cover group with corner rounding (0–360 at 720 px, 360 = circle, default 0 = square) and a glass effect (Off, Sheen, Frosted frame) with strength.
- **Resets:** every slider has its own reset. The Adjust group has a header reset. "Reset all" under the preview restores the default look (background, textures, colours, font, text and bar colour, cover look) but keeps the album, rating, favourites, seed, saved looks and history, and is undoable.
- **Palette:** colours can be dragged to reorder (hold on touch), alongside the up/down buttons. The Adjust group is folded by default.
- **Toolbar:** Undo, Redo, Reset all and Shuffle are icon-only buttons.
- **Old saves:** ratings saved before these settings existed reopen as they were made (album-coloured bar, 24 px corners, rating shown).

## Overview

Build a personal web app that turns an album rating into a 1080×1920 PNG ready for an Instagram story. The user searches an album, sets a 0–100 rating, picks up to three favourite tracks, styles a background generated from the cover's colours, and exports.

- **One user.** No accounts, no backend, no API keys, no analytics.
- **Two devices.** A Windows PC and an Android phone, both in Chrome. It must work well on both.
- **Static hosting.** A public GitHub repo deployed to GitHub Pages. Everything runs in the browser.
- **Local data.** Ratings and designs are stored only on the device. The only network calls are album search and cover images.
- **Customisability is the priority.** The user explicitly wants toggles, combinations and fine control over the background.

The user's coding experience is unknown. Write all the code, and explain setup and deployment steps in plain English in the README. The user works in the Code tab of the Claude desktop app, not a separate IDE. Git and Node.js are installed, and the user has a GitHub account.

## Decisions already made

These were settled with the user. Do not reopen them unless something proves impossible.

| Topic | Decision |
| --- | --- |
| Platform | Website, installable as a PWA on Android |
| Hosting | Public GitHub repo + GitHub Pages |
| Album data | Deezer public API (no key), Apple iTunes Search as cover backup |
| Not used | Spotify (Feb 2026 Developer Mode limits), Album of the Year (no API, no scraping) |
| Rating | 0–100 slider, shown as a drawn bar plus a large number |
| Post text | Album title, artist, release year. Nothing else (no review, no handle) |
| Favourites | Optional, 0–3 tracks, shown as a numbered list (track no. + title), not repeated cover tiles |
| Background | Album colours by default, many styles, stackable textures, seed randomiser |
| Rainbow tones | Off by default, added with an "Iridescence" slider |
| Halftone | A texture toggle usable on any style, not a separate style |
| Fonts | Three bundled choices (see Fonts) |
| History | Yes: saved on-device, with JSON backup export and import |
| Phone | Android, so use the Web Share API for saving and sharing |

## Tech stack and hosting

Use React + TypeScript built with Vite, deployed to GitHub Pages by a GitHub Actions workflow.

| Need | Choice | Why |
| --- | --- | --- |
| Language | TypeScript | Catches mistakes in a project with many settings |
| UI | React | Many controls and panels; well known |
| Build | Vite | Fast, outputs static files for Pages |
| State | Zustand (one store) | Small; easy to save the whole design as JSON |
| Background | Raw WebGL2 fragment shaders | Full control over styles and textures; no three.js needed |
| Colour extraction | Own k-means in OKLab on a downsampled cover | Tiny, no dependency, better colour grouping than RGB |
| Storage | IndexedDB via `idb-keyval` | Simple key-value on-device storage |
| Fonts | `@fontsource/*` packages | Self-hosted woff2, no Google Fonts calls |
| PWA | `vite-plugin-pwa` | Install to Android home screen, offline app shell |

Hosting notes:

- On a free GitHub plan, Pages only works for public repos. That is fine: the repo holds no secrets.
- The site is a project page at `https://<user>.github.io/<repo>/`. Set Vite's `base` to `/<repo>/`.
- Make it a single page with no router. If routing is ever needed, use hash routing.
- Add `.github/workflows/deploy.yml` using `actions/upload-pages-artifact` and `actions/deploy-pages`. In the README, tell the user to set Pages source to "GitHub Actions" in repo settings.

## Album data

Call Deezer with JSONP, because its API does not send CORS headers to browsers. Deezer documents JSONP as the supported browser route.

**Endpoints** (append `output=jsonp&callback=<fn>`):

- Search: `https://api.deezer.com/search/album?q=<query>`. Show cover thumb, title, artist, year and record type (album, EP, single).
- Details: `https://api.deezer.com/album/<id>`. Use `title`, `artist.name`, `release_date`, `cover_xl` (1000×1000) and `tracks.data`.
- Track numbers: use `track_position` if present, else the list index + 1. Handle `disk_number` for multi-disc albums.

**JSONP helper:** unique callback name per call, 8-second timeout, remove the script tag and global callback afterwards, and treat a response with an `error` field as a failure. Debounce search by 300 ms. Deezer allows about 50 requests per 5 seconds.

**Cover image fallback chain.** The PNG export fails if a cross-origin image without CORS approval touches the canvas ("tainted canvas"). It is not yet confirmed whether Deezer's image CDN allows this. So:

1. Load `cover_xl` with `crossOrigin = "anonymous"`. Test it by drawing to a 1×1 canvas and calling `getImageData` in a try/catch.
2. If that fails, query the iTunes Search API (also JSONP, via its `callback` parameter) with `entity=album&term=<artist> <album>`. Take `artworkUrl100` and swap `100x100` for `1200x1200`. Load and test the same way.
3. If that fails, show a clear message and let the user drop or pick an image file. A local file is always safe to export.

Always offer a "Replace cover" button and a manual mode (type title, artist, year and tracks) for albums neither service has.

**Verify first.** Before building features, test steps 1 and 2 in Chrome on desktop and on Android from the deployed Pages URL. Record the result in the README.

Deezer's FAQ says images may not be stored. Save cover URLs in history, never the image files.

## Story layout

The story is a 1080×1920 canvas. Content sits as one vertically centred group inside a safe area that avoids Instagram's top and bottom overlays.

**Safe area.** Keep all content out of the top 250 px and bottom 250 px. This follows commonly cited guidance; verify it on a real story upload and adjust the constant if needed. Show a dashed safe-zone overlay in the editor (toggle, never exported).

**Elements, top to bottom** (sizes in export pixels; tune by eye):

| Element | Size | Rules |
| --- | --- | --- |
| Cover | ~720 px square | Rounded corners ~24 px, soft drop shadow. Grows to ~800 px when favourites are off |
| Album title | ~64 px, bold | Max 2 lines, max width 900 px, shrink to fit, then ellipsis |
| Artist · Year | ~36 px | ~80% opacity |
| Rating bar | 900 × 12 px | Rounded track, filled to rating %, round knob at the end |
| Score | ~160 px, heaviest weight | Whole number 0–100 |
| Favourites label | ~28 px, uppercase, spaced | Optional, on by default; hidden with the section |
| Favourite tracks | ~40 px rows | 1–3 rows: track number in muted tabular figures, then title. Shrink, then ellipsis |

Spacing between groups scales so the whole block stays balanced whether 0, 1, 2 or 3 favourites are shown.

**Text contrast.** For each text block, sample the rendered background behind it and pick white or near-black, whichever passes 4.5:1 contrast. Add a subtle shadow for safety. Offer a Text colour control: Auto (default), Light, Dark.

**Rating bar colour.** Pick the palette colour with the best contrast against the background behind the bar; fall back to the text colour.

The editor uses a normal HTML range input for the rating. The export draws the bar on the canvas instead of capturing the input.

## Background engine

Render the background with one WebGL2 fragment shader on a full-screen quad. A **style** decides the colour shapes; **textures** stack on top; **global controls** tune both. The same seed and settings must always give the same image, in the preview and in the export.

The user supplied five reference images. They read as: (1) grainy purple–pink–white blobs, (2) a smooth pastel glow with no grain, (3) soft-edged organic shapes with grain, (4) swirling colour made of halftone dots, (5) a liquid, stretched holographic look with rainbow edges.

**Palette.** Downsample the cover to ~64×64, run k-means in OKLab, keep 5–6 colours sorted by how much of the cover they cover. Show them as swatches the user can reorder, lock, recolour (colour picker), disable, or reset to extracted. Optional: a "Lift" control that lightens toward pastel, as in reference 2.

**Styles** (one at a time):

| Style | How it works | Reference |
| --- | --- | --- |
| Mesh blobs | 4–8 large radial blobs of palette colours at seeded positions, blended smoothly | 1 |
| Soft glow | 2–4 very large, very soft blobs, low contrast | 2 |
| Organic | Blobs whose edges are domain-warped by noise, with a tighter falloff so shapes show soft edges | 3 |
| Flow | Domain-warped fbm noise mapped through the palette as a gradient, giving stretched, liquid streaks | 4, 5 |
| Linear / Radial / Conic | Classic gradients through the palette, with angle and centre controls | — |

**Textures** (each has an on/off toggle and its own settings; any combination works with any style):

| Texture | Settings |
| --- | --- |
| Grain | Amount, size, mono or colour grain, apply to background only or to the whole story |
| Halftone | Dot cell size, angle, dot shape (round, square, line), colour mode (dots in underlying colour on a dark or light base, or CMY-style colour dots) |
| Iridescence | Strength (0 = album colours only), band frequency, hue shift. Adds thin-film rainbow bands along colour edges |
| Blur | Extra softness over the whole background |
| Vignette | Strength and size |

**Global controls:** scale/zoom, rotation, warp amount, softness, contrast, saturation, brightness, number of palette colours used.

**Seed and randomising:**

- Seed is a number field with a "New seed" button and a lock. Same seed + settings = identical render.
- "Shuffle look" randomises style, settings and textures within tasteful ranges, keeping palette and locked values.
- Every control has a lock so shuffles skip it. Keep a small undo history (last ~20 changes).
- Allow saving the current background as a named preset on-device.

**Technical rules:**

- Use a seeded PRNG (e.g. mulberry32) for blob layout. Pass the seed into the shader's noise hash too.
- One render function takes a resolution and a scale factor. Grain and halftone sizes scale with resolution, so the 1080×1920 export matches the smaller preview.
- Render the preview at reduced resolution while a slider is being dragged, and at full preview resolution on release.
- If WebGL2 is unavailable, fall back to a Canvas 2D mesh-blob approximation and tell the user.

## Fonts

Bundle three fonts, all free under the SIL Open Font License and available as `@fontsource` packages. The user picks one per design; it applies to all text on the story.

| Font | Character | Use |
| --- | --- | --- |
| Rubik (default) | Chunky, rounded, friendly | Closest to the user's draft. Title 700–800, score 900 |
| Space Grotesk | Clean, modern, slightly quirky | A sharper alternative |
| Instrument Serif | Elegant editorial serif | For softer albums; pair its title with Rubik or Space Grotesk numbers if the serif score looks weak |

Wait for `document.fonts.load()` on every needed weight before drawing to the canvas, or the export may fall back to a system font.

## Export and saving

Draw the whole story yourself on a 1080×1920 canvas. Never screenshot the page with html2canvas or similar; those tools get blur, shaders and fonts wrong.

**Render order:**

1. Background shader output at 1080×1920 (read it right after rendering, or use `preserveDrawingBuffer`).
2. Draw it onto a 2D export canvas.
3. Cover with rounded corners and shadow.
4. Title, artist · year, rating bar, score, favourites.
5. Grain over the whole story, if that option is chosen.
6. `canvas.toBlob("image/png")`.

**Saving:**

- **Android:** if `navigator.canShare({ files: [file] })` is true, call `navigator.share()`. The share sheet lets the user post straight to Instagram or save to the gallery.
- **PC, or if sharing is unavailable:** download through a temporary `<a download>` link.
- File name: `artist-album-score.png`, lowercased with unsafe characters replaced by hyphens.
- Optional on PC: "Copy image" using the Clipboard API.

Reuse one export canvas rather than making a new one per export, to save memory on the phone.

## Rating history

Save each rating on the device so the user can reopen, tweak and re-export it later. Keep this simple.

- **When to save:** automatically on export, plus a manual Save button.
- **What to save:** Deezer album id, title, artist, year, cover URL (not the image), rating, chosen favourites, the full design state (style, seed, all settings, palette, font, text colour) and the date.
- **History panel:** list with cover thumbnail, title, artist, score and date. Sort by newest or by score. Tap to reopen in the editor; delete with a confirm.
- **Backup:** "Export backup" downloads all history and saved presets as one JSON file; "Import backup" merges it back, matching on album id. Explain in the UI that the PC and phone keep separate histories, and the backup file is how to move data between them.
- Call `navigator.storage.persist()` once so the browser is less likely to clear the data.

## Editor layout

The live story preview is always visible; controls sit beside it on PC and below it on the phone. Use a dark, neutral UI so the story's colours stand out.

**Control groups** (the same groups on both devices):

1. **Album:** search box with results, Replace cover, manual mode.
2. **Rating:** slider plus a number field for exact values.
3. **Tracks:** favourites on/off, tracklist with checkboxes (max 3, a counter shows 0/3), reorder with up/down buttons, label on/off.
4. **Background:** style picker with small live thumbnails, palette swatches, global controls, seed.
5. **Textures:** one card per texture with its toggle and settings.
6. **Text:** font choice, text colour (Auto, Light, Dark).
7. **Export:** Share/Save, Copy image (PC), Save to history.

Also: a History panel, a safe-zone overlay toggle, and Undo/Redo.

**PC (wide screens):** preview on the left, scaled to fit the window height; controls in a scrollable right panel with collapsible groups.

**Android (narrow screens):** preview in the top ~55% of the screen; controls in a bottom panel with a tab per group. Touch targets at least 44 px. Sliders must not fight page scrolling.

Add a PWA manifest and icon so Chrome offers "Add to Home screen". The app shell should open offline; search simply shows an offline message.

For testing on the phone before deploying, run the dev server with `--host` so the phone can open it over the same Wi-Fi, and tell the user the address to type.

## Build order

Build in this order and show the user a working result after each step, so they can redirect early. Commit to Git after each working step.

1. **Scaffold and deploy.** Empty Vite + React + TS app live on GitHub Pages via Actions. README explains every setup step plainly, including creating the GitHub repo and connecting it.
2. **Cover test.** Confirm the Deezer and iTunes cover routes export cleanly on desktop and Android Chrome. Record results.
3. **Search and album details** with the JSONP helper, results list, tracklist and manual mode.
4. **Static story** on canvas: cover, text, rating bar, score, favourites, fonts, contrast, safe zone.
5. **Palette extraction** and the first style (Mesh blobs) with seed.
6. **Remaining styles, textures and controls**, with locks, Shuffle look and undo.
7. **Export and sharing** (Web Share on Android, download on PC).
8. **History and backup.**
9. **PWA, mobile polish and performance** on a mid-range Android phone.

**Done when:**

- [ ] Searching an album and exporting a story takes under a minute
- [ ] Exported PNG is exactly 1080×1920 and matches the preview
- [ ] Same seed and settings give an identical background every time
- [ ] Favourites work with 0, 1, 2 and 3 tracks and the layout stays balanced
- [ ] Text stays readable on very light, very dark and busy backgrounds
- [ ] All five background looks from the user's references can be recreated
- [ ] Any texture combination works with any style
- [ ] Android share sheet can send the PNG to Instagram or the gallery
- [ ] History survives closing the browser; backup round-trips between devices
- [ ] Works when a cover can't be fetched (upload fallback)

## Pitfalls to avoid

- **Tainted canvas:** always set `crossOrigin` before `src`, and test an image before export. Never draw an untested remote image on the export canvas.
- **Preview and export drifting apart:** use one render function with a scale factor for both.
- **Fonts missing from the PNG:** await font loading before drawing.
- **Blank WebGL read:** read pixels immediately after drawing, or enable `preserveDrawingBuffer`.
- **Broken Pages paths:** wrong Vite `base` gives a blank page on GitHub Pages.
- **Leaky JSONP:** remove script tags and callbacks; time out stuck requests.
- **Phone memory:** reuse canvases and WebGL contexts; don't create one per slider change.
- **Scope creep:** no Spotify, no Album of the Year scraping, no backend, no accounts, no analytics, no extra post text.
- **Storing cover files:** save URLs only.

## Sources

- [Spotify: Update on Developer Access and Platform Security (Feb 2026)](https://developer.spotify.com/blog/2026-02-06-update-on-developer-access-and-platform-security)
- [Deezer FAQs for developers](https://support.deezer.com/hc/en-gb/articles/360011538897-Deezer-FAQs-For-Developers)
- [Deezer API and CORS (DEV Community)](https://dev.to/reynaldi/create-a-cool-music-chart-site-with-deezer-api-no-backend-needed-386e)
- [MDN: Use cross-origin images in a canvas](https://developer.mozilla.org/en-US/docs/CORS_Enabled_Image)
- [GitHub's plans](https://docs.github.com/en/enterprise-server@3.23/get-started/learning-about-github/githubs-plans)
- [album-of-the-year-api on PyPI (no official AOTY API)](https://pypi.org/project/album-of-the-year-api/)
