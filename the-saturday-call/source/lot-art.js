(() => {
  "use strict";

  window.drawLotArt = function drawLotArt(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) return;

    const W = 1018;
    const H = 370;
    const ink = "#17262a";
    const blue = "#45626a";
    const darkBlue = "#30484d";
    const lightBlue = "#9bada5";
    const cream = "#f4deb0";
    const pale = "#fae9c7";
    const orange = "#c85633";
    const bright = "#db7044";
    const rust = "#9a442c";

    function path(data, fill, stroke = ink, width = 2) {
      const shape = new Path2D(data);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(shape);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke(shape);
      }
    }

    function oval(x, y, rx, ry, fill, stroke = null, rotation = 0, width = 2) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke();
      }
    }

    function details(lines, color = ink, width = 1.4) {
      for (const line of lines) path(line, null, color, width);
    }

    ctx.save();
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.fillStyle = cream;
    ctx.fillRect(0, 0, W, H);
    oval(811, 97, 90, 90, bright);

    // Midcentury utility wires and the low silhouettes beyond the lot.
    details([
      "M0 68 Q132 106 270 51 Q400 108 539 57 Q688 46 764 0",
      "M0 80 Q132 115 270 59 Q405 115 539 65 Q688 56 778 0",
      "M262 54 L259 219 M269 47 L267 217 M245 56 L283 54 M251 47 L281 46",
      "M536 57 L534 201 M542 52 L539 199 M519 57 L555 55"
    ], darkBlue, 1.05);
    path("M0 231L0 193L23 190L29 182L44 184L54 166L65 170L76 184L92 182L108 171L119 181L157 177L198 189L221 176L232 183L266 190L311 184L342 197L393 197L429 187L479 193L507 181L526 184L544 176L566 189L647 184L695 190L728 170L753 173L781 181L822 177L856 184L881 172L899 179L923 173L954 190L977 186L996 169L1018 173L1018 244Z", lightBlue, null);
    path("M0 222 Q268 214 483 223 Q716 213 1018 212 L1018 324 L0 324Z", blue, null);
    path("M0 272 Q286 237 550 247 Q768 237 1018 248 V370 H0Z", darkBlue, null);
    details([
      "M0 291 L256 267 M24 369 L214 291 M139 362 L337 296 M910 308 L1018 320",
      "M0 312 L165 286 M915 263 L1018 267"
    ], lightBlue, 2.1);
    details(["M5 246 Q170 233 325 233 M827 236 L1018 233"], cream, 2.3);
    details(["M0 239 L234 224 M831 223 L1018 218"], ink, 1.35);

    // The roadside fiberglass cow sits on a low island at the left edge.
    oval(133, 259, 108, 12, ink, null, -0.02);
    path("M32 253 L72 245 L195 241 L232 249 L213 256 L63 263Z", lightBlue, ink, 1.2);
    path("M82 201 L72 244 L82 245 L98 210 M106 202 L113 240 L122 239 L120 201 M175 197 L162 238 L173 239 L187 199 M198 199 L201 231 L211 231 L211 194", cream);
    path("M70 182 Q57 192 59 211 Q54 213 53 223 L60 223 Q68 209 68 194 L80 191Z", blue);
    path("M71 179 Q96 173 112 177 Q135 174 150 181 Q172 163 190 168 L197 163 Q205 167 207 172 Q223 174 224 187 L213 196 Q201 197 199 205 Q184 214 178 207 Q151 215 133 210 Q109 223 88 211 Q66 204 71 179Z", pale);
    path("M86 177 Q111 174 118 184 L113 193 L118 199L103 207 L91 204 L92 195 L80 190Z", darkBlue, null);
    path("M143 180L156 177L168 181L165 194L158 194L157 210L132 212L134 201L127 196Z", darkBlue, null);
    path("M189 172 Q177 176 181 183 L193 192 L201 188 L202 178 Q199 169 189 172Z", darkBlue, null);
    path("M210 182 Q224 179 227 187 L218 196 L206 195 L204 190Z", bright, ink, 1.1);
    path("M190 173 Q185 158 178 155 Q181 171 185 178 M207 174 Q215 167 219 160 Q220 171 212 179", cream, ink, 1.2);
    oval(206, 180, 2.2, 2.2, ink);
    oval(219, 187, 1.8, 1, ink);
    details(["M87 238L94 219 M114 237L116 222 M165 236L172 220 M200 229L200 214"], blue, 1.2);

    // The long hood, fin, whitewalls, twin lights and thin chrome of a period sedan.
    oval(590, 320, 350, 24, ink, null, -0.035);
    path("M232 263 L243 231 L272 218 L410 206 L459 163 L493 154 L629 148 Q662 148 687 167 L734 204 L823 205 L888 188 L875 213 L922 224 L929 276 L906 300 L842 309 Q842 270 806 263 Q775 267 762 305 L436 314 Q427 271 388 272 Q350 272 338 311 L264 308 L233 289Z", orange, ink, 3);
    path("M270 220 L407 208 L462 161 L495 151 L629 146 Q660 147 686 165 L737 198 L679 198 L657 180 L476 187 L432 214 L276 234Z", pale, ink, 2.3);
    path("M425 209 L467 170 L602 161 L606 199 Z", darkBlue, ink, 1.7);
    path("M618 160 Q658 160 681 179 L709 197 L619 199Z", darkBlue, ink, 1.7);
    path("M455 187 L524 173 L478 198 L435 206Z M543 173 L567 171 L513 202 L493 203Z M632 169 L649 171 L674 192 L658 193Z", lightBlue, null);
    path("M242 244L411 225L704 214L850 214L894 220L909 229L799 227L653 236L511 241L267 264L236 259Z", bright, ink, 1.5);
    path("M259 265 Q436 248 558 242 L796 228 L921 231 L924 245 L794 243 L567 259 L435 271 L272 287Z", cream, ink, 1.9);
    path("M237 279 L280 290 L338 289 L333 310 L258 311 L233 293Z M437 288 L763 279 L756 306 L441 313Z M841 284 L924 269 L929 287 L901 307 L843 309Z", rust, ink, 1.45);
    path("M244 263L268 267L268 296L239 287Z M231 281L247 288L253 301L276 301L280 311L252 313L229 294Z", pale, ink, 1.6);
    path("M835 213 L878 206 L902 222 L880 230 L842 222Z", pale, ink, 1.2);
    for (const [x, y, r] of [[380, 308, 32], [804, 301, 30]]) {
      oval(x, y, r + 3, r + 3, ink);
      oval(x, y, r - 6, r - 6, cream, darkBlue, 0, 3);
      oval(x, y, r - 11, r - 11, blue, ink, 0, 2);
      oval(x, y, r - 19, r - 19, lightBlue, ink, 0, 1.4);
      oval(x, y, 4, 4, ink);
    }
    oval(247, 271, 9, 11, pale, ink, -0.27, 1.5);
    oval(260, 275, 6, 8, cream, ink, -0.27, 1.5);
    details([
      "M615 200 L620 267 L613 294", "M702 198 Q728 224 736 254 L730 293",
      "M630 251 L652 250", "M710 244 L729 243", "M442 297L753 287",
      "M264 275 L264 290 M258 282 L266 286 M252 285 L258 289", "M870 218L913 226"
    ]);
    details(["M253 235 L404 218 M462 304L725 298 M859 300L910 290"], pale);

    // Left figure. A light windowpane jacket, narrow tie, and tipped trilby.
    path("M411 306 L478 299 L501 370 H455 L439 336 L426 370 H377Z", darkBlue, ink, 2.6);
    path("M412 304 L445 311 L441 334 L426 370 H403Z", blue, null);
    path("M402 219 Q418 199 438 193 L461 195 Q487 207 495 226 L497 252 L485 271 L490 313 Q454 326 406 316 L403 294 L382 303 L374 287 L390 259Z", cream, ink, 2.7);
    path("M420 201 L438 198 L464 204 L476 238 L469 267 L484 312 L436 319 L440 281 L421 251Z", orange, null);
    path("M418 205 L436 199 L458 208 L459 230 L441 278 L419 234Z", pale, ink, 1.7);
    path("M436 215 L445 213 L450 222 L444 228 L447 246 L439 267 L434 248 L438 229 L432 223Z", rust, ink, 1.1);
    path("M411 211 L401 229 L412 236 L405 242 L437 279 L426 232 L430 205Z", cream, ink, 1.4);
    path("M453 209 L462 203 L474 227 L465 237 L473 241 L442 277 L456 235Z", cream, ink, 1.4);
    path("M383 275 L371 276 L360 270 L345 274 L342 283 L355 286 L365 291 L379 292Z", bright, ink, 1.6);
    path("M486 227 Q498 240 502 248 Q504 257 510 247 L527 227 L540 236 L522 265 Q504 284 493 272 L479 255Z", cream, ink, 2);
    path("M528 228 L535 216 L540 214 L543 220 L550 216 L555 218 L551 230 L539 238Z", bright, ink, 1.6);
    details([
      "M393 262 L382 283 M401 272 L412 264 M408 294 L421 286",
      "M477 269 Q469 266 460 273 M456 292 L478 288",
      "M467 220 L480 228 M478 254 L493 264 M398 235 L409 231",
      "M388 299 L399 295 M415 311 L431 307 M463 307 L484 303",
      "M412 245 L419 244 M410 251 L423 249 M411 257 L426 255"
    ], darkBlue, 1.3);
    path("M434 178 L431 201 L437 213 L452 217 L465 208 L458 190Z", bright, ink, 1.6);
    path("M416 148 Q423 127 449 131 Q474 135 476 156 L473 166 L485 177 L472 181 L472 194 L462 201 Q445 202 434 188 L427 185 Q418 189 415 181 Q405 174 411 164 L418 165Z", bright, ink, 2.45);
    path("M426 153 Q436 149 444 152 L439 173 L433 174 L437 190 L427 183 Q416 185 413 177 L417 170 L421 170Z", darkBlue, null);
    path("M471 154 L479 157 L478 161 L470 162 L469 169 L458 172 L451 165 L443 166 L445 162 L456 160Z", ink, null);
    path("M432 170 Q424 169 424 177 L433 178 L436 174 M460 187 Q465 188 469 185", null, ink, 1.3);
    details(["M461 181 L469 179 M444 193 L452 196"], rust, 1.25);
    path("M412 143 L419 128 Q425 118 438 119 L451 124 L460 121 Q470 120 473 132 L479 142 L488 147 Q493 152 481 156 L417 162 Q397 161 395 156 Q395 149 412 143Z", darkBlue, ink, 2.2);
    path("M410 143 Q445 146 478 138 L480 145 Q446 155 406 151Z", orange, ink, 1.3);
    details(["M418 136 L429 125 Q437 123 442 127", "M401 157 Q442 162 483 151"], lightBlue, 1.2);

    // Right figure. A petrol-blue jacket and a swept-back, un-hatted silhouette.
    path("M721 291 L779 302 L804 370 H769 L752 332 L746 370 H708Z", ink, darkBlue, 2.2);
    path("M731 306 L743 315 L731 370 H715 M769 318L789 369", blue, null);
    path("M700 188 Q714 177 735 186 L753 187 Q775 192 787 205 L808 251 L801 273 L788 266 L793 315 Q774 327 733 320 L701 309 L715 260 L708 243 L693 255 L669 252 L654 230 L660 218 L680 231Z", blue, ink, 2.7);
    path("M736 184 L751 188 L768 198 L757 219 L764 226 L740 273 L727 285 L730 265 L720 228Z", darkBlue, ink, 1.5);
    path("M730 186 Q743 184 757 197 L745 222 L744 234 L729 266 L724 247 L722 218Z", cream, ink, 1.5);
    path("M734 200 L741 205 L740 215 L737 220 L740 231 L728 254 L726 234 L731 215 L728 210Z", orange, ink, 1.2);
    path("M725 190 L716 195 L707 225 L717 231 L713 241 L731 272 L725 233 L730 204Z", lightBlue, ink, 1.3);
    path("M755 193 L767 195 L783 214 L766 224 L773 230 Q756 251 732 273 L752 229Z", lightBlue, ink, 1.3);
    path("M788 249 L796 252 L799 269 L792 280 L785 279 L784 266 L780 261Z", bright, ink, 1.4);
    path("M654 223 L649 213 L642 210 L639 203 L634 202 L632 207 L634 217 L642 226 L652 233Z", bright, ink, 1.6);
    details([
      "M695 241 L699 249 M703 220 L707 220 M661 234 L666 232 M681 237 L691 234",
      "M783 231 L793 246 M774 257 L784 257 M769 268 L760 266 M748 294 L775 295 M747 299 L774 301",
      "M715 277 L735 278 M711 303 L727 308 M775 312 L786 306"
    ], ink, 1.65);
    details(["M773 211 Q789 218 796 245 M707 248 Q716 257 717 264"], lightBlue, 1.2);
    path("M729 168 L728 185 L736 201 L747 203 L753 192 L749 177Z", bright, ink, 1.65);
    path("M715 140 Q718 125 741 128 Q765 130 770 149 L763 163 L770 171 L760 175 L758 187 L750 192 Q733 191 722 177 L715 178 Q706 176 710 165 L717 160Z", bright, ink, 2.3);
    path("M715 141 Q709 130 714 121 Q717 113 731 113 Q743 103 756 109 Q759 111 766 111 Q777 110 780 116 Q781 123 771 134 Q761 140 748 136 L740 145 L732 145 L728 159 L720 160 L718 169 L712 166 L714 154 Q708 148 715 141Z", ink, ink, 1.9);
    path("M719 134 Q732 132 740 127 Q755 127 769 119 M722 124 Q735 127 749 117", null, blue, 2.3);
    path("M722 166 Q715 162 715 170 Q716 176 724 176 M745 157 Q753 153 758 157 M751 163 L755 162 M746 179 Q752 180 758 178", null, ink, 1.4);
    path("M748 187 L758 183 L754 188 L749 191 L742 189Z", rust, null);
    oval(750, 163, 1.7, 1.5, ink);
    oval(730, 279, 2.2, 2.2, cream, ink, 0, 0.75);
    oval(725, 294, 2.1, 2.1, cream, ink, 0, 0.75);

    // Low-contrast flecks sit in the inks like aged offset printing.
    let seed = 319423;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 4800; i++) {
      const x = random() * W;
      const y = random() * H;
      ctx.globalAlpha = 0.06 + 0.16 * random();
      ctx.fillStyle = i % 3 ? pale : ink;
      ctx.fillRect(x, y, 0.3 + random() * 1.45, 0.4 + random() * 0.75);
    }
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.6;
    ctx.strokeRect(9, 9, W - 18, H - 18);
    ctx.restore();
  };

  window.drawJoPortrait = function drawJoPortrait(canvas) {
    const ctx = canvas.getContext("2d");
    if (!ctx || !canvas.width || !canvas.height) return;
    const ink = "#202528";
    const cream = "#f6deaf";
    const silver = "#9fafaa";
    const coral = "#d46e54";
    const wine = "#873c43";
    const skin = "#e1a177";

    function shape(data, fill, stroke = ink, width = 2.5) {
      const outline = new Path2D(data);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill(outline);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.stroke(outline);
      }
    }

    function dot(x, y, radius, color, outline) {
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      if (outline) {
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = outline;
        ctx.stroke();
      }
    }

    ctx.save();
    ctx.setTransform(canvas.width / 128, 0, 0, canvas.height / 128, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.fillStyle = "#304f54";
    ctx.fillRect(0, 0, 128, 128);
    dot(65, 62, 54, "#68948d");
    dot(64, 62, 47, "#557e7b");

    shape("M24 127Q26 107 43 100L61 93L87 90L108 97Q122 106 124 128Z", coral);
    shape("M88 103 Q105 100 114 109L123 128H75Z", wine, null);
    shape("M62 72 L61 95L69 104Q78 109 90 95L86 73Z", skin);
    shape("M63 87Q71 97 88 92L85 79Z", wine, null);
    shape("M51 40Q47 18 59 13 Q63 6 81 9 Q96 8 104 22L109 42Q113 49 105 64L57 61Q48 54 51 40Z", wine);
    shape("M52 42Q56 39 59 26Q66 15 77 17Q80 14 89 17Q95 13 100 20Q110 29 106 44L106 54L97 60L53 57Z", silver);
    shape("M55 42Q68 37 69 25Q78 26 78 18 M72 39Q84 37 89 26Q93 25 95 21 M91 38Q100 35 102 28", null, cream, 3);
    shape("M56 41Q67 34 70 27M76 40Q88 35 92 28M96 39Q101 35 104 31", null, "#607871", 1.8);
    shape("M60 45Q70 44 76 37Q83 40 90 39 L100 46 L98 56 L104 67L99 70Q98 79 91 86L86 89Q70 89 64 82L59 73Q51 74 51 65Q51 59 57 59Z", skin);
    shape("M56 61Q54 63 58 69M60 71Q67 74 70 80M96 60L95 68L99 68", null, wine, 1.4);
    shape("M59 49Q67 52 78 52L80 54L86 54L88 51Q99 52 103 48L102 58Q98 64 91 61L87 57L81 57Q79 66 71 65Q65 64 61 59Z", ink, null);
    shape("M63 54L76 55Q74 62 69 61Z M90 54L100 52Q98 60 93 59Z", cream, null);
    shape("M68 58 Q71 55 74 58M94 56Q96 54 98 55", null, ink, 1.6);
    shape("M78 75Q83 71 86 74Q90 71 94 73Q92 79 85 79Q81 78 78 75Z", wine, null);
    shape("M82 75L91 74", null, cream, 1.05);
    dot(59, 73, 3, cream, wine);
    dot(57, 78, 2.5, cream, wine);
    for (const [x, y] of [[63, 98], [67, 103], [73, 106], [79, 106], [85, 103], [89, 98]]) dot(x, y, 2.5, cream, wine);

    // Ribbed radio grille, tilt stand, and the hand on the microphone.
    shape("M36 104L55 101L62 124L39 126Z", "#546b68");
    shape("M27 79Q27 69 40 67Q54 67 57 78L59 100Q58 111 44 112Q30 112 28 102Z", silver, ink, 2.8);
    shape("M33 79Q34 73 41 73 M34 83L51 81M34 89L52 87M35 95L53 93M36 101L54 99M39 106L52 105", null, ink, 2);
    shape("M31 83L32 98", null, cream, 2.2);
    shape("M38 122L24 112L21 107Q20 103 23 102L30 106L32 104L24 97Q23 92 27 93L38 101L42 110L51 114L49 125Z", skin, ink, 2);
    shape("M23 103L28 103M25 97L28 97 M40 117 L45 120", null, wine, 1.7);
    shape("M31 128L38 119L51 119L60 128Z", coral, ink, 1.8);
    ctx.restore();
  };
})();
