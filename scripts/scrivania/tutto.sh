#!/bin/bash
# Dalla scena alle immagini della pagina. BLENDER è un Python con il modulo bpy, numpy e Pillow.
set -e; cd "$(dirname "$0")"; P=${BLENDER:-python3}; mkdir -p cotto out
$P prepara.py
$P esporta.py ../../public/scrivania/geometria.bin
for m in giorno sera; do
  $P cuoci.py $m con 2048 64; $P cuoci.py $m senza 2048 64; $P cuoci.py $m muro 1536 140
  $P cuoci.py $m aperto 4096 32; $P cuoci.py $m sollevati 4096 32; $P cuoci.py $m chiuso 4096 22
  $P pulisci.py $m-chiuso $m-aperto $m-sollevati $m-muro $m-con-piano $m-con-tappeto $m-senza-piano $m-senza-tappeto
done
$P componi.py ../../public/scrivania giorno sera
