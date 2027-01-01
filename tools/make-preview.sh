#!/usr/bin/env bash
# Make a tagged web preview of a beat and add it to tracks.json.
#
#   tools/make-preview.sh "path/to/beat.wav" "Track Title" 98 Uplifting
#
# Needs ffmpeg and node. Run from the project root.
# Result: public/audio/<track-id>.mp3 (128 kbps, disabeltz tag mixed in at the start)
#         and an entry added to (or replaced in) public/tracks.json.
set -euo pipefail

if [ "$#" -lt 4 ]; then
  echo "Usage: $0 <beat file> <title> <bpm> <mood>" >&2
  exit 1
fi

BEAT="$1"; TITLE="$2"; BPM="$3"; MOOD="$4"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TAG="$ROOT/tools/tag.wav"
ID="$(printf '%s' "$TITLE" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-+|-+$//g')"
OUT="$ROOT/public/audio/$ID.mp3"

[ -f "$BEAT" ] || { echo "Beat file not found: $BEAT" >&2; exit 1; }
[ -f "$TAG" ]  || { echo "Missing tag file: $TAG" >&2; exit 1; }
[ -n "$ID" ]   || { echo "Title must contain letters or numbers" >&2; exit 1; }

# Beat is leveled to -16 LUFS; the tag sits 3 dB lower and plays once at the very start.
ffmpeg -hide_banner -loglevel error -y -i "$BEAT" -i "$TAG" -filter_complex \
  "[0:a]aformat=channel_layouts=stereo,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=44100[b];\
[1:a]aformat=channel_layouts=stereo,aresample=44100,volume=-3dB[t];\
[b][t]amix=inputs=2:duration=first:normalize=0:dropout_transition=0,alimiter=limit=0.89[o]" \
  -map "[o]" -ar 44100 -ac 2 -c:a libmp3lame -b:a 128k \
  -metadata title="$TITLE" -metadata artist="disabeltz" "$OUT"

TRACKS="$ROOT/public/tracks.json" node -e '
const fs = require("fs");
const [id, title, bpm, mood] = process.argv.slice(1);
const p = process.env.TRACKS;
let list = [];
try { list = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) {}
const entry = { id, title, bpm: Number(bpm) || 0, mood, file: "/audio/" + id + ".mp3" };
const i = list.findIndex((t) => t.id === id);
if (i >= 0) list[i] = entry; else list.push(entry);
fs.writeFileSync(p, JSON.stringify(list, null, 2) + "\n");
console.log("tracks.json now has " + list.length + " track(s).");
' "$ID" "$TITLE" "$BPM" "$MOOD"

echo "Wrote $OUT"
