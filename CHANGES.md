# CHANGES — v1.43.3 → v1.43.4

- Export: back to one video element per file (the approach that exported before), waits for a picture before recording, always feeds the recorder, releases video decoders afterwards, and reports details if the file is empty.
- The 1.43.3 change did not fix the empty export.
