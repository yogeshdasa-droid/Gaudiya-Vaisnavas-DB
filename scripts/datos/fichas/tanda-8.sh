# bash tanda-8.sh <puerto> — lo que decidió Whisper el 1-1-2027: dos parejas, dos gurus que no cuadraban y dos libros fuera de los Cancioneros. Dos veces = nada nuevo.
cd "$(dirname "$0")/.." && P=$1 && F=fichas && set -e
node unir.mjs $F/parejas-3-2027-01-01.json $P
node campos-editar.mjs $F/corregir-8-2027-01-01.json $P
node $F/libros-8-2027-01-01.mjs $P
