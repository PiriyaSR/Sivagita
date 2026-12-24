# Sri Siva Gita PWA — Chapters 1–3

## Add chapter audio to GitHub

Put your MP3 files in `data/audio/` using these exact names:

- `chapter-01.mp3`
- `chapter-02.mp3`
- `chapter-03.mp3`

Upload/drag the MP3 files into the `data/audio` folder in your GitHub repository and commit the changes. The app automatically loads the matching file in each chapter. If a chapter MP3 is not present, its YouTube fallback is shown.

## Offline playback

Open each chapter once while online and start/load its MP3. The service worker caches successfully requested MP3 files for later offline playback. Browser storage can still be cleared or evicted by the browser, so offline caching is not a permanent archive.

## Important

The app cannot write files directly into GitHub from a browser drag-and-drop area without GitHub authentication. Upload the files through GitHub's repository interface (or commit them using Git).
