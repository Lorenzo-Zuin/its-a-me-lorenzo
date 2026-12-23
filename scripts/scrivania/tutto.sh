#!/bin/bash
# Dalla scena alle immagini della pagina. BLENDER è un Python con il modulo bpy, numpy e Pillow.
set -e; cd "$(dirname "$0")"; P=${BLENDER:-python3}; mkdir -p cotto out
$P prepara.py; $P prepara_mensola.py
$P esporta.py ../../public/scrivania/geometria.bin
for m in giorno sera; do
  $P cuoci.py $m con 2048 64; $P cuoci.py $m senza 2048 64; $P cuoci.py $m muro 2048 110
  $P cuoci.py $m aperto 4096 32; $P cuoci.py $m sollevati 4096 32; $P cuoci.py $m chiuso 4096 22
  $P cuoci.py $m mensola 2048 72; $P cuoci.py $m smontata 2048 48; $P cuoci.py $m libera 2048 24
  $P pulisci.py $m-mensola $m-smontata $m-libera $m-chiuso $m-aperto $m-sollevati $m-muro $m-con-piano $m-con-tappeto $m-senza-piano $m-senza-tappeto
done
$P componi.py ../../public/scrivania giorno sera
$P togli_dadi.py ../../public/scrivania
# Il ramen ha la sua immagine, più fitta: si guarda da vicino.
$P ramen.py prepara
for m in giorno sera; do
  for c in aperto chiuso sollevati; do $P ramen.py $m $c 2048 48; done
  $P pulisci.py ramen-$m-aperto ramen-$m-chiuso ramen-$m-sollevati
done
$P ramen.py componi ../../public/scrivania
