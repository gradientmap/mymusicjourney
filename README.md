# Album Story Maker

A web app that turns an album rating into a 1080×1920 picture for an Instagram story.

**Open it here:** https://gradientmap.github.io/mymusicjourney/

Nothing to install or sign up for. Everything runs in your browser, and your ratings are stored only
on the device you use.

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

---

## Install it on your Android phone

1. Open https://gradientmap.github.io/mymusicjourney/ in Chrome.
2. Tap the **⋮** menu, then **Add to Home screen** (or **Install app**), then **Install**.
3. The app gets its own icon and opens full screen, like a normal app.

Once it has been opened once, it also opens without internet. Search and covers still need a
connection; History, saved looks and everything else work offline. (On a PC, Chrome shows a small
install icon at the right of the address bar.)

On the phone, the controls sit in tabs under the preview: Album, Rating, Tracks, Cover, Background,
Textures, Text, Export and History. Swipe the row of tabs sideways to see them all.

---

## Saving your story

Open the **Export** section.

- **On an Android phone:** tap **Share or save**. The share sheet opens: pick Instagram to post the
  story straight away, or Photos or Files to keep it. **Download instead** saves the picture to your
  Downloads folder.
- **On a PC:** **Download PNG** saves the picture to your Downloads folder. **Copy image** puts it on
  the clipboard, so you can paste it into another app.

The picture is always exactly 1080 × 1920 pixels and looks the same as the preview. The safe-zone
guide is never part of it. The file is named after the artist, album and score, for example
`beyonce-renaissance-88.png` (without the score if the rating is hidden).

---

## Your rating history

Every story you export is saved in the **History** section, and **Save to history** saves without
exporting. There is one entry per album: saving the same album again updates it. Tap an entry to
reopen it exactly as you left it.

- History is kept **only in the browser on that device**. Your PC and your phone each have their own.
- Cover pictures aren't stored, only their web address, so reopening needs an internet connection to
  show the cover. If you used an image file from your device as the cover, you'll be asked to pick it
  again.
- Clearing your browser's data also clears your history, so export a backup now and then.

### Moving ratings between devices (backup)

1. On the first device, open **History** and tap **Export backup**. A file like
   `album-story-backup-2026-12-03.json` is saved to your Downloads folder.
2. Get the file to the other device, for example by emailing it to yourself or putting it in Google Drive.
3. On the other device, open **History**, tap **Import backup** and pick the file.

Importing only adds and updates; it never deletes anything. When both devices have the same album,
the most recently saved version wins. Saved looks (background presets) are included too.

---

## Updates

When a new version of the app is published, a banner says **"A new version is ready"**. Tap
**Reload** to switch, or **Later** to finish what you're doing first. Nothing reloads by itself, so a
story you're editing is never lost.
