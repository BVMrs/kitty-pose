# asset-metadata: do the 17 meme photos carry hidden metadata?

**Question.** The open "provenance and licence of the 17 meme photos" decision is blocked on the owner. Before they
answer: do the files in `assets/` leak anything beyond pixels (EXIF GPS/camera/author, XMP, comments, ICC, appended
data), which would matter both for privacy and for tracing provenance?

**Method.** `lab/asset-metadata/scan.py` walks every JPEG segment up to start-of-scan (APPn, COM) and checks for
bytes after EOI. It walks GIF blocks properly (comment, plain-text and non-NETSCAPE application extensions). Run:
`python3 -I lab/asset-metadata/scan.py assets`. A first draft regex-matched the GIF bytes and gave false
"comments" inside LZW data. The final scanner parses blocks, and the false hits are gone.

**Results.**
- 16 JPEGs: the only segment is the 18-byte JFIF APP0 header. No EXIF, XMP, COM, ICC, or trailing bytes. Non-JFIF metadata total: **0 bytes**.
- `laugh-point.gif`: 6 frames, a NETSCAPE loop block and graphic-control blocks only. No comment or extension
  data.
- Every JPEG is baseline, 3 components, 273 to 720 px, 10 to 55 KB. The files were all re-encoded (JFIF-only, no
  camera tags). The whole `assets/` directory is 476 KB, one commit (40e2657, 2026-11-07).
- So the files **cannot** answer provenance. There is no author, software or source tag to trace, and the only
  evidence is the commit. Nothing private is embedded either, so no scrub is needed before the repo is published.

**Next for the planner.**
- Negative result on privacy. Do not spend more on metadata.
- The provenance decision must come from the owner. Suggest an `assets/SOURCES.md` listing the origin URL or
  licence per file. The scanner can be rerun as a guard when assets are added (assert 0 non-JFIF bytes).
- Limits: this checks container metadata only. It does not detect watermarks or recognisable people, and it can't
  tell if an image is copyrighted.
