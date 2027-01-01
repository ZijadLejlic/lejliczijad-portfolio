#!/usr/bin/env bash
# Compresses one video for the site (P2.WORK.07, ADR-029). The original is only read.
# Usage: scripts/video/compress.sh <original.mp4> <name> [poster second]
#   -> public/video/<name>.mp4, and .output/video/<name>.png when a poster second is given.
# Needs ffmpeg with libx264. H.264 High, 8-bit 4:2:0 and AAC play on every iPhone; `faststart` puts
# the index first, so playback starts before the whole file has arrived.
set -euo pipefail

if [ $# -lt 2 ]; then
  sed -n '3,4p' "$0" >&2
  exit 2
fi
input=$1
name=$2
poster_at=${3:-}

# Limit of one Cloudflare static asset (25 MiB).
max_bytes=$((25 * 1024 * 1024))
# The player is at most 352 px wide, so 720 px covers a 2x screen; smaller originals keep their size.
max_short_side=720
output="public/video/$name.mp4"
mkdir -p public/video

scale="scale='if(lt(iw,ih),min($max_short_side,iw),-2)':'if(lt(iw,ih),-2,min($max_short_side,ih))'"
nice -n 10 ffmpeg -v error -y -i "$input" -map 0:v:0 -map '0:a:0?' -map_metadata -1 \
  -vf "$scale:flags=lanczos:out_range=tv:out_color_matrix=bt709,format=yuv420p" \
  -color_primaries bt709 -color_trc bt709 -colorspace bt709 \
  -c:v libx264 -preset medium -crf 25 -maxrate 2500k -bufsize 5000k \
  -profile:v high -level 4.0 -g 60 -threads 5 -movflags +faststart \
  -c:a aac -b:a 128k "$output"

if [ -n "$poster_at" ]; then
  mkdir -p .output/video
  ffmpeg -v error -y -ss "$poster_at" -i "$input" -frames:v 1 -vf "$scale:flags=lanczos" \
    ".output/video/$name.png"
fi

bytes=$(wc -c <"$output" | tr -d ' ')
echo "$output: $((bytes / 1024)) KiB"
if [ "$bytes" -gt "$max_bytes" ]; then
  echo "$output is over the 25 MiB limit of a Cloudflare static asset." >&2
  exit 1
fi
