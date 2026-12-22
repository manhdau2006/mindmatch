#!/bin/sh
# Biên dịch các hình TikZ thành PNG trong images/. Chạy từ thư mục figures_src:  sh build.sh
set -e
out() { case "$1" in cong_luong_nghiep_vu) echo ../images/chuong1_luong_nghiep_vu ;;
  cong_kien_truc) echo ../images/chuong2/kien_truc_tong_the ;;
  cong_erd) echo ../images/chuong2/erd_tong_the ;;
  *) echo ../images/chuong2/$1 ;; esac; }
for f in cong_*.tex; do
  n=${f%.tex}
  xelatex -interaction=nonstopmode -halt-on-error "$f" >/dev/null || { echo "LỖI: $f"; tail -20 "$n.log"; exit 1; }
  pdftoppm -png -r 250 -singlefile "$n.pdf" "$(out $n)"
  echo "OK $f -> $(out $n).png"
done
rm -f *.aux *.log
