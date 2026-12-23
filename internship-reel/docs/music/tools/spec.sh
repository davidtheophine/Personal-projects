#!/bin/bash
# spec.sh <render dir> <out.png> : the music stems summed, 0–17.5 s, 1750 px wide (100 px/s), cut lines in white
D="$1"; OUT="$2"
FF=/opt/homebrew/bin/ffmpeg
ins=(); n=0
for f in "$D"/music-*.wav; do ins+=(-i "$f"); n=$((n+1)); done
CUTS="3.4 4.35 5.25 6.1 6.9 7.7 8.65 9.55 10.4 11.8 12.35 12.85 13.3 13.75 14.4 16.3 16.9"
draw=""
for c in $CUTS; do x=$(python3 -I -c "print(int($c*100))"); draw="$draw,drawbox=x=$x:y=0:w=1:h=40:color=white@0.9:t=fill"; done
$FF -nostdin -y -loglevel error "${ins[@]}" -filter_complex "amix=inputs=$n:normalize=0,aformat=channel_layouts=mono,atrim=0:17.5,showspectrumpic=s=1750x500:legend=0:scale=log:fscale=log:start=40:stop=16000:color=intensity[s];[s]null$draw" "$OUT"
