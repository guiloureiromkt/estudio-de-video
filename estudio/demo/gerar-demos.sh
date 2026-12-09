#!/usr/bin/env bash
# Gera toda a mídia de exemplo dos moldes, só com código (Chrome, ImageMagick e ffmpeg).
# Nada aqui é foto, vídeo ou voz de alguém: troque cada arquivo pelo seu quando for fazer um vídeo de verdade.
# Uso: bash demo/gerar-demos.sh   (de dentro da pasta estudio/)
set -euo pipefail
cd "$(dirname "$0")/.."
P=public
mkdir -p $P/demo $P/capas $P/papercraft
CHROME=$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)
FONTE=$(fc-match -f '%{file}' 'DejaVu Sans:bold' 2>/dev/null || true)

# As cores saem de src/tema.ts (bloco MARCA): rode de novo depois de trocar a marca e a mídia de exemplo vem nela.
cor() { sed -n "/export const MARCA/,/};/s/^ *$1: *\"\(#[0-9A-Fa-f]\{6\}\)\".*/\1/p" src/tema.ts; }
PRINCIPAL=$(cor principal); SECUNDARIA=$(cor secundaria); CLARO=$(cor claro); ESCURO=$(cor escuro); CINZA=$(cor cinza)
for c in "$PRINCIPAL" "$SECUNDARIA" "$CLARO" "$ESCURO"; do
  [[ "$c" =~ ^#[0-9A-Fa-f]{6}$ ]] || { echo "não consegui ler as cores de MARCA em src/tema.ts"; exit 1; }
done
# a página de exemplo vira uma cópia temporária com as cores da marca
PAGINA="$PWD/demo/.pagina-na-marca.html"
trap 'rm -f "$PAGINA"' EXIT
sed -e "s/#2F5BEA/$PRINCIPAL/g; s/#1FA37A/$SECUNDARIA/g; s/#F4F4F2/$CLARO/g; s/#141414/$ESCURO/g" demo/pagina.html > "$PAGINA"

# 1. A página de exemplo, capturada em 1440 px de largura e 2x de densidade (o CaseCard e o SplitScreen rolam por ela).
if [ -n "$CHROME" ]; then
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=2 \
    --window-size=1440,2500 --screenshot=$P/demo/site.png "file://$PAGINA" >/dev/null 2>&1
  magick $P/demo/site.png -quality 88 $P/demo/site.jpg && rm -f $P/demo/site.png
else
  echo "sem Chrome: pulei a página de exemplo (public/demo/site.jpg)"; fi

# 2. Silêncio para os moldes que pedem um áudio.
ffmpeg -nostdin -loglevel error -y -f lavfi -i anullsrc=r=44100:cl=mono -t 10 -q:a 9 $P/demo/silencio.mp3
ffmpeg -nostdin -loglevel error -y -f lavfi -i anullsrc=r=44100:cl=mono -t 10 $P/papercraft/audio.wav

# 3. "Seu rosto aqui": um boneco simples sobre um degradê, 8 s, no lugar do vídeo de quem fala.
#    O zoom lento abre do centro (x e y), para o boneco não sair do lugar; a etiqueta é pequena para caber quando o estilo
#    mostra só uma faixa estreita do vídeo.
magick -size 1080x1080 gradient:"$PRINCIPAL"-"$ESCURO" \
  -fill "$CLARO" -draw 'circle 540,430 540,250' -draw 'ellipse 540,1010 330,300 180,360' \
  ${FONTE:+-font "$FONTE"} -fill "$ESCURO" -pointsize 44 -gravity center -annotate +0+330 'seu vídeo aqui' \
  $P/demo/rosto.png
ffmpeg -nostdin -loglevel error -y -loop 1 -i $P/demo/rosto.png -f lavfi -i anullsrc=r=44100:cl=mono \
  -vf "zoompan=z='1+0.0003*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=240:s=1080x1080:fps=30,format=yuv420p" -t 8 -c:v libx264 -c:a aac -shortest $P/demo/rosto.mp4
rm -f $P/demo/rosto.png

# 3a. O mesmo boneco sobre fundo cinza, para os estilos em que o texto na cor da marca fica por cima do vídeo (roteiro fala).
#     A etiqueta vai dentro da cabeça: é o lugar que as legendas e os títulos desses estilos deixam livre.
magick -size 1080x1080 gradient:"#4A4A4A"-"$ESCURO" \
  -fill "$CINZA" -draw 'circle 540,430 540,250' -draw 'ellipse 540,1120 360,400 180,360' \
  ${FONTE:+-font "$FONTE"} -fill "$ESCURO" -pointsize 40 -gravity center -annotate +0-110 'seu vídeo aqui' \
  $P/demo/rosto-neutro.png
ffmpeg -nostdin -loglevel error -y -loop 1 -i $P/demo/rosto-neutro.png -f lavfi -i anullsrc=r=44100:cl=mono \
  -vf "zoompan=z='1+0.0003*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=240:s=1080x1080:fps=30,format=yuv420p" -t 8 -c:v libx264 -c:a aac -shortest $P/demo/rosto-neutro.mp4
rm -f $P/demo/rosto-neutro.png

# 3c. O boneco já recortado, para os dois estilos que soltam a pessoa do fundo (roteiro moldura):
#     sobre a cor clara do tema (estilo de fundo claro) e sobre uma imagem de formas (estilo de fundo trocado, em pé e deitado).
APOIO=$(cor apoio)
magick -size 1080x1080 xc:"$CLARO" \
  -fill "$APOIO" -draw 'circle 540,430 540,250' -draw 'ellipse 540,1120 360,400 180,360' \
  ${FONTE:+-font "$FONTE"} -fill "$CLARO" -pointsize 54 -gravity center -annotate +0+370 'seu vídeo aqui' \
  $P/demo/rosto-recortado.png
magick -size 1080x1920 gradient:"$SECUNDARIA"-"$ESCURO" \
  -fill "$PRINCIPAL" -draw 'circle 250,420 250,160' -fill "$CLARO" -draw 'polygon 700,180 1010,760 390,760' \
  -fill "$APOIO" -draw 'circle 540,1150 540,900' -draw 'ellipse 540,2040 470,640 180,360' \
  ${FONTE:+-font "$FONTE"} -fill "$CLARO" -pointsize 60 -gravity center -annotate +0+700 'seu vídeo aqui' \
  $P/demo/rosto-sobre-fundo.png
magick -size 1920x1080 gradient:"$SECUNDARIA"-"$ESCURO" \
  -fill "$PRINCIPAL" -draw 'circle 380,330 380,90' -fill "$CLARO" -draw 'polygon 1500,90 1790,620 1210,620' \
  -fill "$APOIO" -draw 'circle 960,560 960,380' -draw 'ellipse 960,1180 400,440 180,360' \
  ${FONTE:+-font "$FONTE"} -fill "$CLARO" -pointsize 54 -gravity center -annotate +0+420 'seu vídeo aqui' \
  $P/demo/rosto-sobre-fundo-deitado.png
for n in rosto-recortado rosto-sobre-fundo rosto-sobre-fundo-deitado; do
  ffmpeg -nostdin -loglevel error -y -loop 1 -i $P/demo/$n.png -f lavfi -i anullsrc=r=44100:cl=mono \
    -vf "format=yuv420p" -r 30 -t 8 -c:v libx264 -c:a aac -shortest $P/demo/$n.mp4
  rm -f $P/demo/$n.png
done

# 3b. Três imagens de apoio de exemplo, só de formas, para os estilos que cobrem a fala com imagem (roteiro fala).
for n in 1 2 3; do
  case $n in
    1) FUNDO="gradient:$SECUNDARIA-$ESCURO"; FORMA="circle 540,560 540,250" ;;
    2) FUNDO="gradient:$CLARO-$CINZA";       FORMA="rectangle 240,330 840,930" ;;
    3) FUNDO="gradient:$ESCURO-$PRINCIPAL";  FORMA="polygon 540,260 880,900 200,900" ;;
  esac
  magick -size 1080x1350 "$FUNDO" -fill "$CLARO" -draw "$FORMA" -quality 86 $P/demo/apoio-$n.jpg
done

# 4. A ilustração da capa: um boneco recortado sobre fundo amarelo (o letreiro vai em cima).
magick -size 1080x1500 xc:'#FFCC02' \
  -fill "$ESCURO" -draw 'circle 540,560 540,330' -draw 'roundrectangle 250,820 830,1500 160,160' \
  -fill "$CLARO" -draw 'circle 460,540 460,505' -draw 'circle 620,540 620,505' \
  -fill "$ESCURO" -draw 'circle 470,545 470,530' -draw 'circle 630,545 630,530' \
  $P/capas/ilustra.png

# 5. Recortes de papel para o Papercraft (fundo transparente).
magick -size 600x600 xc:none -fill "$PRINCIPAL" -draw 'polygon 300,40 370,230 570,230 410,350 470,550 300,430 130,550 190,350 30,230 230,230' $P/papercraft/estrela.png
magick -size 600x600 xc:none -fill "$SECUNDARIA" -draw 'circle 300,300 300,60' -fill "$CLARO" -draw 'circle 300,300 300,180' $P/papercraft/anel.png
magick -size 800x500 xc:none -fill "$CLARO" -stroke "$ESCURO" -strokewidth 10 -draw 'roundrectangle 20,20 780,480 50,50' \
  -fill "$PRINCIPAL" -stroke none -draw 'rectangle 90,110 520,150' -draw 'rectangle 90,200 680,240' -draw 'rectangle 90,290 400,330' $P/papercraft/cartao.png

# 6. Sem metadados nas imagens.
exiftool -q -overwrite_original -all= $P/demo/*.jpg $P/capas/*.png $P/papercraft/*.png 2>/dev/null || true
echo "demos geradas em $P/"
