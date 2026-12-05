# Album Story Maker

A personal web app that turns an album rating into a 1080×1920 picture for an Instagram story.

**Live site:** https://gradientmap.github.io/mymusicjourney/

Everything runs in your browser. There are no accounts and no server, and your ratings are stored only on the device you use.

---

## What it can do

- **Album:** search Deezer (with Apple's iTunes as a cover backup), replace the cover with your own
  image, or type an album in by hand.
- **Rating:** 0–100 slider shown as a bar and a big score. The bar can follow the text colour, use an
  album colour or a colour you pick. The rating can also be hidden from the story.
- **Tracks:** up to three favourite tracks as a numbered list, with or without the "Favourites" label.
- **Cover:** corner rounding from square to circle, and an optional glass effect (Sheen or Frosted).
- **Background:** colours taken from the cover (reorder, recolour, lock or turn off each one), seven
  styles, adjustments, a seed for repeatable results, Shuffle look, and saved looks.
- **Textures:** grain, halftone, iridescence, blur and vignette, in any combination.
- **Text:** six fonts (Rubik, Space Grotesk, Instrument Serif, Inter, Grenze Gotisch, Pixelify), with
  white or black text picked automatically for readability, or set by hand.
- **Tools:** Undo/Redo, Reset all (back to the default look), safe-zone guide for Instagram's overlays.
- **Saving:** share sheet on Android, download or copy on PC, on-device history and backup files.

All nine build steps from the original plan are done; everything above that isn't in the plan was
added afterwards.

---

## Install it on your Android phone

1. Open https://gradientmap.github.io/mymusicjourney/ in Chrome.
2. Tap the **⋮** menu, then **Add to Home screen** (or **Install app**), then **Install**.
3. The app gets its own icon and opens full screen, like a normal app.

Once it has been opened once, it also opens without internet. Search and covers still need a
connection; the History, saved looks and everything else work offline. (On the PC, Chrome shows a
small install icon at the right of the address bar, if you want it there too.)

On the phone, the controls sit in tabs under the preview: Album, Rating, Tracks, Cover, Background,
Textures, Text, Export and History. Swipe the row of tabs sideways to see them all.

---

## Saving your story

Open the **Export** section at the bottom of the controls.

- **On your Android phone:** tap **Share or save**. The share sheet opens: pick Instagram to post the
  story straight away, or Photos or Files to keep it. **Download instead** saves the picture to your
  Downloads folder.
- **On your PC:** **Download PNG** saves the picture to your Downloads folder. **Copy image** puts it
  on the clipboard, so you can paste it into another app.

The picture is always exactly 1080 × 1920 pixels and looks the same as the preview. The safe-zone
guide is never part of it. The file is named after the artist, album and score, for example
`beyonce-renaissance-88.png` (without the score if the rating is hidden).

## Your rating history

Every story you export is saved in the **History** section, and **Save to history** saves without
exporting. There is one entry per album: saving the same album again updates it. Tap an entry to
reopen it exactly as you left it (rating, favourites, colours, background, font, bar colour and cover style).

- History is kept **only in the browser on that device**. Your PC and your phone each have their own.
- Cover pictures aren't stored, only their web address, so reopening needs an internet connection to
  show the cover. If you used an image file from your device as the cover, you'll be asked to pick it
  again.

### Moving ratings between your PC and phone (backup)

1. On the first device, open **History** and tap **Export backup**. A file like
   `album-story-backup-2026-12-03.json` is saved to your Downloads folder.
2. Get the file to the other device, for example by emailing it to yourself or putting it in Google Drive.
3. On the other device, open **History**, tap **Import backup** and pick the file.

Importing only adds and updates; it never deletes anything. When both devices have the same album,
the most recently saved version wins. Saved looks (background presets) are included too.

It's a good idea to export a backup now and then, because clearing your browser's data also clears
your history.

---

## How it's put together (in plain words)

- **The code** lives in this folder on your PC and in the GitHub repo
  [gradientmap/mymusicjourney](https://github.com/gradientmap/mymusicjourney).
- **GitHub Pages** hosts the live website for free.
- **GitHub Actions** is a robot that GitHub runs for you. Each time new code is pushed to GitHub,
  it builds the site and publishes it. The instructions it follows are in
  `.github/workflows/deploy.yml`. You don't need to touch that file.
- **Node.js** and **npm** are the tools that build the site on your own computer.
  `npm install` downloads the building blocks the app uses into a `node_modules` folder.
  That folder is never uploaded to GitHub.
- **The app icons** in `public/icons` are drawn by `scripts/make-icons.mjs`. To change them, edit that
  file and run `node scripts/make-icons.mjs`.

---

## One-time setup (already done for this project)

You only need these steps again if you set the project up on a new computer.

1. **Install the tools.** Install [Git](https://git-scm.com/) and [Node.js](https://nodejs.org/) (the LTS version).
2. **Create the GitHub repo.** On github.com, click **+** → **New repository**. Name it `mymusicjourney`,
   set it to **Public**, and leave every "Add a README / .gitignore / license" box unticked.
   Public is required because GitHub Pages is only free for public repos. That's fine: the repo holds no passwords or keys.
3. **Connect this folder to the repo** (in a terminal opened in this folder):

   ```powershell
   git init -b main
   ```

   ```powershell
   git remote add origin https://github.com/gradientmap/mymusicjourney.git
   ```

4. **Turn on GitHub Pages.** On the repo page go to **Settings** → **Pages** (left sidebar).
   Under **Build and deployment** → **Source**, choose **GitHub Actions**. There is nothing else to fill in.
5. **Push the code.** The first push may open a browser window asking you to sign in to GitHub. That's normal.

   ```powershell
   git push -u origin main
   ```

6. **Watch it deploy.** Open the repo's **Actions** tab. A run called "Deploy to GitHub Pages" appears.
   It takes about a minute. When it shows a green tick, the live site is updated.

### Setting up on a new computer

```powershell
git clone https://github.com/gradientmap/mymusicjourney.git
```

Then open the new `mymusicjourney` folder and run:

```powershell
npm install
```

---

## Everyday use

### See the app on your PC while working on it

```powershell
npm run dev
```

Then open the address it prints (usually http://localhost:5173/mymusicjourney/). The page updates by itself when the code changes.
Press **Ctrl + C** in the terminal to stop it.

### See the app on your Android phone before publishing

Your phone and PC must be on the **same Wi-Fi**.

```powershell
npm run dev:phone
```

The terminal prints a **Network** address, for example `http://192.168.1.23:5173/mymusicjourney/`.
Type that exact address into Chrome on your phone. If Windows asks whether to allow Node.js
through the firewall, allow it on **private networks**.

### Publish changes to the live site

Save your work as a commit and push it. GitHub Actions does the rest.

```powershell
git add -A
```

```powershell
git commit -m "Describe what changed"
```

```powershell
git push
```

After about a minute the new version is published. The small "Build …" time near the top of the
page tells you which version you're looking at.

The app keeps a copy of itself on each device so it can open without internet. When a new version is
published, a banner says **"A new version is ready"**. Tap **Reload** to switch (or **Later** to finish
what you're doing first). Nothing reloads by itself, so a story you're editing is never lost. The banner
can take a few minutes to appear, because GitHub caches pages for up to 10 minutes.

### Check the site builds without publishing

```powershell
npm run build
```

---

## If something goes wrong

- **The live site is a blank page.** The `base` setting in `vite.config.ts` must match the repo name
  (`/mymusicjourney/`). If you rename the repo, change it there too.
- **The Actions run failed (red cross).** Click the run, then the failed step, to read the error.
  You can ask Claude to look at it.
- **"404 There isn't a GitHub Pages site here".** Pages isn't switched on yet. Do setup step 4, then re-run
  the workflow from the **Actions** tab (**Deploy to GitHub Pages** → **Run workflow**).
- **History is empty after a change of web address** (for example when the GitHub account was renamed
  from thatsnowymusic to gradientmap). Browsers keep saved data per address, so the old history stays
  with the old one. If the app installed from the old address still opens, use **Export backup** there,
  then **Import backup** on the new site.
- **`git push` is rejected.** Someone (or GitHub's website) changed the repo. Run `git pull` first, then push again.

---

## Test results

### Cover images (build step 2, tested 3 December 2026)

Question: can album covers from Deezer and iTunes be drawn into the story and saved as a PNG?
(If a website's images don't give permission, the browser blocks saving the picture. This is called a "tainted canvas".)

Tested from the live site (then at `https://thatsnowymusic.github.io/mymusicjourney/`, before the GitHub account was renamed to gradientmap) with three albums:
Daft Punk – Discovery, Frank Ocean – Blonde, Charli xcx – BRAT.

| Device | Deezer cover (`cover_xl`, 1000×1000) | iTunes cover (1200×1200) |
| --- | --- | --- |
| Windows, Chrome 156 | ✅ Exports (3/3) | ✅ Exports (3/3) |
| Android, Chrome | ✅ Exports (3/3) | ✅ Exports (3/3) |

**Result:** Deezer covers can be used directly. iTunes stays as the backup if a Deezer cover fails, and
picking an image file from the device is the last fallback. The app still tests every cover before export,
in case either service changes its settings.
