#!/bin/sh
# Optional. Recreate the small font subsets from locally installed OFL fonts.
set -eu
cd "$(dirname "$0")"
base=/usr/share/fonts/truetype/sand-box/google
fonttools varLib.instancer "$base/Cinzel/Cinzel-VariableFont_wght.ttf" wght=850 --output=title.ttf 2>/dev/null
pyftsubset title.ttf --unicodes=U+0020-007E --flavor=woff2 --output-file=title.woff2
rm title.ttf
pyftsubset "$base/Barlow Condensed/BarlowCondensed-SemiBold.ttf" --unicodes=U+0020-007E,U+00B7,U+2019,U+2190-2193 --flavor=woff2 --output-file=ui.woff2
pyftsubset /usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc --font-number=0 --text='黒紐武田。おぬし、我が誇りたるこの黄金の髪に泥を塗ったなそのお言葉聞き捨てなりませぬ拙者断じてそのような真似はいたしておりませぬ己の名誉は己で守るそれが武田の家に生まれし者の務めにござる' --flavor=woff2 --output-file=jp.woff2
