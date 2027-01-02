# bash tanda-7.sh <puerto> — la tanda 7 entera, en orden (1-1-2027). Dos veces = nada nuevo.
cd "$(dirname "$0")/.." && P=$1 && F=fichas && set -e
node unir.mjs $F/parejas-2027-01-01.json $P
for f in gauranga-318 rasika-1302 syamakisora-1531; do node govinda-split.mjs $F/$f.json $P; done
node campos-editar.mjs $F/corregir-7-2027-01-01.json $P
node campos-vacios.mjs $F/huecos-7-2027-01-01.json $P
node bajo-su-guru.mjs $F/linaje-7-2027-01-01.json $P
node $F/linaje-7-2027-01-01.mjs $P
node $F/huecos/dias.mjs $P $F/huecos-7-2027-01-01.json
