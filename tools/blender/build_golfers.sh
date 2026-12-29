#!/bin/sh
# Rebuilds both golfers. Needs: pip install bpy scipy pillow, and MPFB_DATA pointing at mpfb2/src/mpfb/data
set -e; cd "$(dirname "$0")"; O=${1:-/tmp/golfers}; mkdir -p "$O"; python3 hairtex.py "$O"
for S in male female; do (python3 golfer.py $S "$O" && python3 skin.py $S "$O") > "$O/$S.log" 2>&1 & done; wait; python3 pack.py "$O" ../../assets/golfer
