# Black Galaxy Ghost Machine · Studio 79

Studio 79 is a browser studio with a two-part sequencer, a sample-based drum machine, a patch bay and a reel-to-reel recorder. The controls, room artwork, fonts and Dust ’79 drum sounds all travel in **index.html**.

## Open the studio

Open `index.html` in a current browser, or serve the folder on localhost. For example, run `python3 -m http.server 8000 --bind 127.0.0.1` from the folder and open [the studio](http://127.0.0.1:8000/). The file tools use browser APIs available on localhost and HTTPS. Enable local browser storage to keep named kits between sessions.

Select **Drums** in the sequencer. Click a triangle to listen to a sound, click its name to replace it, or choose **Original** to restore that row from Dust ’79. Tap a step to add a hit and drag up or down to change its velocity. **Play** runs both instruments. **Mute** follows the selected instrument and remembers its setting. The question mark opens the field guide.

## Repeat a drum bar

Kick sits at the bottom, with Snare directly above it. In **Drums**, the lights under the numbered keys show which bars contain hits. Switch to **Synth** to see where the synth plays.

1. View the bar you want to repeat and press **Copy bar** below the drum grid. The amber window shows the copied bar number.
2. Choose a destination with a numbered key or the step arrows. Press **Paste bar**. The selected bar gets all 16 steps across all 13 rows, including rests and velocities.
3. Choose more bars and press **Paste bar** again. The copy stays available across patterns until you copy another bar or reload the studio.

Each paste replaces the drums in the visible bar and leaves synth notes and kit settings alone. Pasting a beat beyond the loop extends it. Pasting an empty bar clears those 16 steps. **Undo** restores the last edit. The **Copy** button beside **New** still duplicates the whole pattern.

## Keep a kit or share it

| Action | What it keeps |
| --- | --- |
| **Save kit** | A named preset for this browser and site, including the sample assignments and each row’s level, tune and pan. |
| **Export kit** | A portable `.s79kit` file containing the active kit, including unsaved changes, original sample files, slot settings and the current drum mix, mute and draw velocity. |
| **Save** in the main toolbar | A project file with the sequence, synth, current kit, effects, routing and tape, if recorded. |

To share, use **Drums → Export kit**, give the kit a name and select **Download kit**. The original audio, file names and any metadata embedded in the samples travel with the kit. Share only material you have permission to distribute.

On the receiving computer, open this version of Studio 79 and choose **Drums → Import kit**. Review the sound count and name. If that name already exists, the studio suggests a separate copy. Leave the checkbox selected to restore the drum mix, mute and draw velocity on load, or clear it to keep the current project’s values. A muted kit needs to be unmuted to hear it.

The kit file preserves empty rows and all sample bytes. The receiving browser must be able to decode the original sample formats. WAV files are a good choice for moving between systems. Patterns, synth settings, patch cables and tape stay with the project. See [the file format](KIT-FORMAT.md) for details.

## Publish on GitHub Pages

1. If you downloaded an archive, unzip it. Place `index.html` and the accompanying files at the top of your repository and commit them. Keep personal kits and project backups elsewhere.
2. In the repository, open **Settings → Pages**. Choose **Deploy from a branch**.
3. Select the branch containing these files, choose **/(root)**, and save. Open the site link when GitHub finishes publishing.

There is no build step. The single HTML file also works by itself. See [GitHub’s Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

Each browser manages its own library. Export important kits and projects before clearing site data or moving to another address. Studio 79 processes your samples locally.

## Included assets

Dust ’79 uses edited drum one-shots generated with Sound. The embedded [Unbounded typeface](https://github.com/google/fonts/tree/main/ofl/unbounded) is distributed under the [SIL Open Font License](Unbounded-OFL.txt).
