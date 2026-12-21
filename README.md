# Sri Siva Gita — Offline PWA (content-loaded build)

## Upload to GitHub Pages
Upload the complete contents of this folder to the repository root (keep the `data/` folder). Enable GitHub Pages in repository settings.

## Scripture content included
All 16 chapter JSON files are populated from the two PDFs supplied for this project:
- Tamil source: `tamil_siva_gita.pdf` (chapter page ranges recorded in each chapter JSON).
- Sanskrit source: `Shiva Gita.pdf` (chapter page ranges recorded in each chapter JSON).

The app displays each chapter as continuous Tamil or Sanskrit text. Audio fields are intentionally empty; they can be filled later in `data/chapters.json`.

## Important transcription note
The Tamil PDF's embedded text layer is not reliably extractable, so Tamil text was obtained using OCR. Sanskrit was also OCR-transcribed for consistent page-based extraction. This is a **populated working transcription, not a proofread critical edition**. OCR can misread characters, punctuation, verse numerals, sandhi, and the small superscript phonetic markers in the Tamil text. Inline numeric markers detected between Tamil letters were converted to Unicode superscripts where possible, but some marks may still need visual correction against the source PDFs. Please do not treat the transcription as error-free for chanting, teaching, or publication until it has been proofread.

Each chapter JSON includes `source_pages` for checking the corresponding pages in the original PDFs. The script is stored as one continuous text block per language; verse-level audio sync is not implemented.

## Offline update
The service worker cache is bumped to `siva-gita-v4`. After uploading, refresh the site once online so the new files are cached. If an older version persists, clear the site's cached data or unregister its service worker and reload.
