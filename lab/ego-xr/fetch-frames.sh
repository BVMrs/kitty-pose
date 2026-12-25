#!/bin/sh
# usage: sh fetch-frames.sh DATADIR label...   downloads those labels' JPEGs into DATADIR/frames/<label>/ (revision pinned)
d=$1; shift
base=https://huggingface.co/datasets/travis-moore/egocentric-xr-hand-gestures/resolve/f39772def12b8817e23c495a35c0b20ce985da0f/data
for l in "$@"; do
  mkdir -p "$d/frames/$l"
  awk -F, -v l="$l" 'NR>1 && $5==l {print $1}' "$d/metadata.csv" | xargs -P 6 -I{} sh -c 'curl -sSfL --retry 3 -m 90 -o "$1/frames/$2/${3##*/}" "$4/$3"' _ "$d" "$l" {} "$base"
done
