(() => {
  'use strict';

  const PI = Math.PI;
  const TAU = 2 * PI;
  const rgb = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const palette = {
    snow: 'a9bdc1', ice: '88a4aa', darkIce: '637e8b', edge: '273c49',
    street: '262833', roadMark: 'b2946c', concrete: '6c7478',
    copper: '9a493a', rust: '6c302d', trim: 'dec495', stucco: 'c78663',
    timber: '4d2524', darkWood: '2d1e21', wood: '915e43', gold: 'd89c62',
    booth: '6c292d', seat: '993e43', teal: '3d686c', tealSeat: '587f7c',
    amber: 'ffbd69', brass: 'c78641', lamp: 'ffe7b1',
    cow: 'ddd5b1', spots: '3d3029', shadow: '242e37',
  };

  const positions = [
    [-8.0, 1.60, -1.85], [-5.70, 1.60, 0.15], [-3.12, 1.60, -1.65],
    [0.67, 1.60, -1.65], [3.20, 1.60, 0.15], [5.66, 1.60, -1.85],
  ];
  const signPositions = {
    cactus: [-10.5, 6.65, 3.75],
    entrance: [-1.14, 2.72, 3.67],
    market: [8.98, 2.17, 1.92],
    lot: [11.04, 1.57, -3.45],
  };

  const vertex = `#version 300 es
    precision highp float;
    layout (location=0) in vec3 aPosition;
    layout (location=1) in vec3 aNormal;
    layout (location=2) in vec2 aUv;
    layout (location=3) in vec3 iCenter;
    layout (location=4) in vec3 iSize;
    layout (location=5) in vec3 iAngle;
    layout (location=6) in vec4 iColor;
    layout (location=7) in float iDecal;
    uniform vec3 uCenter;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform vec3 uEye;
    uniform vec2 uScale;
    out vec3 vWorld;
    out vec3 vNormal;
    out vec2 vUv;
    out vec4 vColor;
    flat out float vDecal;
    vec3 rotate(vec3 p, vec3 a) {
      vec3 c=cos(a), s=sin(a);
      p.xy=mat2(c.z,s.z,-s.z,c.z)*p.xy;
      p.yz=mat2(c.x,s.x,-s.x,c.x)*p.yz;
      p.xz=mat2(c.y,-s.y,s.y,c.y)*p.xz;
      return p;
    }
    void main(){
      vec3 p=rotate(aPosition*iSize,iAngle)+iCenter;
      vec3 d=p-uCenter;
      gl_Position=vec4(dot(d,uRight)*uScale.x,dot(d,uUp)*uScale.y,-dot(d,uEye)*0.045,1.);
      vNormal=normalize(rotate(aNormal/max(iSize,vec3(.003)),iAngle));
      vWorld=p;
      vColor=iColor;
      vDecal=iDecal;
      vUv=aUv;
    }`;

  const fragment = `#version 300 es
    precision highp float;
    in vec3 vWorld;
    in vec3 vNormal;
    in vec4 vColor;
    in vec2 vUv;
    flat in float vDecal;
    uniform sampler2D uSigns;
    out vec4 fragColor;
    float noise(vec2 p) {
      return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
    }
    float lamp(vec3 p, vec3 origin, float size){
      return 1./(1.+size*dot(p-origin,p-origin));
    }
    void main(){
      if (vDecal >= 0.) {
        float row=floor(vDecal/2.), col=mod(vDecal,2.);
        vec2 uv=vec2((vUv.x*.976+.012+col)*.5,(vUv.y*.976+.012+row)*.25);
        vec4 sign=texture(uSigns,uv);
        fragColor=vec4(sign.rgb,1.);
        return;
      }
      if (vColor.w < -5.) {
        float r=length((vUv-.5)*2.);
        float bloom=exp(-r*r*5.6)*max(0.,1.-r);
        fragColor=vec4(vColor.rgb,bloom*.29);
        return;
      }
      if (vColor.w < -.04) {
        float r=length((vUv-.5)*2.);
        float opacity=pow(max(0.,1.-r*r),1.65)*(-vColor.w);
        fragColor=vec4(vColor.rgb,opacity);
        return;
      }
      vec3 normal=normalize(vNormal);
      vec3 key=normalize(vec3(-.35,.88,.55));
      float sun=max(dot(normal,key),0.);
      float top=max(0.,normal.y);
      vec3 warm=vec3(.44,.225,.12);
      float inside=step(-8.9,vWorld.x)*step(vWorld.x,6.8)*step(-3.7,vWorld.z)*step(vWorld.z,2.28);
      float lamps=1.22*lamp(vWorld,vec3(-1.16,1.4,3.4),.40)
        +.84*lamp(vWorld,vec3(8.8,1.35,1.53),.32)
        +.65*lamp(vWorld,vec3(-10.45,3.6,3.9),.22)
        +inside*(.58 + .42*lamp(vWorld,vec3(-5.5,2.1,-.6),.18)
        +.46*lamp(vWorld,vec3(3.5,2.1,-.6),.18));
      float fleck=noise(floor(vec2(gl_FragCoord.x,gl_FragCoord.y)*.64));
      float surface=noise(floor(vec2(vWorld.x+vWorld.y*.53,vWorld.z+vWorld.y*.92)*105.));
      float textureValue=(fleck-.5)*.024+(surface-.5)*.029;
      vec3 light=vec3(.71,.69,.76)+vec3(.33,.30,.26)*sun+vec3(.07,.10,.14)*top+warm*lamps;
      vec3 color=vColor.rgb*light+textureValue;
      color=mix(color,vColor.rgb*1.22,clamp(vColor.w,0.,1.));
      color += vColor.rgb*max(0.,vColor.w-1.)*.10;
      fragColor=vec4(color,1.);
    }`;

  function toolShapes() {
    const result = {};
    const vertexWithNormal = (out, p, n, uv = [0, 0]) => out.push(...p, ...n, ...uv);
    const triangle = (out, a, b, c, n) => {
      vertexWithNormal(out, a, n, [0, 0]);
      vertexWithNormal(out, b, n, [1, 0]);
      vertexWithNormal(out, c, n, [1, 1]);
    };
    const quad = (out, a, b, c, d, n) => {
      triangle(out, a, b, c, n);
      vertexWithNormal(out, a, n, [0, 0]);
      vertexWithNormal(out, c, n, [1, 1]);
      vertexWithNormal(out, d, n, [0, 1]);
    };
    const lo = -.5;
    const hi = .5;
    const c = [[lo, lo, lo], [hi, lo, lo], [hi, hi, lo], [lo, hi, lo],
      [lo, lo, hi], [hi, lo, hi], [hi, hi, hi], [lo, hi, hi]];
    const box = [];
    for (const [i, j, k, l, n] of [
      [4, 5, 6, 7, [0, 0, 1]], [1, 0, 3, 2, [0, 0, -1]],
      [5, 1, 2, 6, [1, 0, 0]], [0, 4, 7, 3, [-1, 0, 0]],
      [7, 6, 2, 3, [0, 1, 0]], [0, 1, 5, 4, [0, -1, 0]],
    ]) quad(box, c[i], c[j], c[k], c[l], n);
    result.box = box;

    const sphere = [];
    const spherePoint = (a, b) => [Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)];
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i < 11; i++) {
        const a = TAU * i / 11;
        const b = PI * j / 7;
        const aa = TAU * (i + 1) / 11;
        const bb = PI * (j + 1) / 7;
        for (const p of [spherePoint(a, b), spherePoint(aa, b), spherePoint(aa, bb),
          spherePoint(a, b), spherePoint(aa, bb), spherePoint(a, bb)]) {
          vertexWithNormal(sphere, p.map(x => x * .5), p);
        }
      }
    }
    result.sphere = sphere;

    const cylinder = [];
    for (let i = 0; i < 14; i++) {
      const a = TAU * i / 14;
      const b = TAU * (i + 1) / 14;
      const ax = .5 * Math.cos(a), az = .5 * Math.sin(a);
      const bx = .5 * Math.cos(b), bz = .5 * Math.sin(b);
      const n = [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)];
      quad(cylinder, [ax, lo, az], [bx, lo, bz], [bx, hi, bz], [ax, hi, az], n);
      triangle(cylinder, [0, lo, 0], [ax, lo, az], [bx, lo, bz], [0, -1, 0]);
      triangle(cylinder, [0, hi, 0], [bx, hi, bz], [ax, hi, az], [0, 1, 0]);
    }
    result.cylinder = cylinder;

    const face = [];
    quad(face, [lo, lo, 0], [hi, lo, 0], [hi, hi, 0], [lo, hi, 0], [0, 0, 1]);
    result.face = face;
    const floor = [];
    quad(floor, [lo, 0, hi], [hi, 0, hi], [hi, 0, lo], [lo, 0, lo], [0, 1, 0]);
    result.floor = floor;
    return result;
  }

  function makeSigns() {
    const image = document.createElement('canvas');
    image.width = 1024;
    image.height = 1024;
    const ctx = image.getContext('2d');
    const lettering = (y, value, color, font) => {
      ctx.fillStyle = color;
      ctx.font = font;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, 256, y, 436);
    };
    const tile = (n, color, edge, lines, detail = '') => {
      ctx.save();
      ctx.translate((n % 2) * 512, (3 - Math.floor(n / 2)) * 256);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 512, 256);
      ctx.strokeStyle = edge;
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, 476, 220);
      ctx.lineWidth = 3;
      ctx.strokeRect(31, 31, 450, 194);
      if (detail === 'check') {
        for (let x = 0; x < 24; x++) {
          ctx.fillStyle = x % 2 ? '#f0d6a3' : '#823a32';
          ctx.fillRect(x * 22, 0, 22, 16);
          ctx.fillRect(x * 22, 240, 22, 16);
        }
      }
      for (const line of lines) lettering(...line);
      ctx.restore();
    };
    tile(0, '#49242a', '#bd714d', [
      [97, 'CACTUS LANTERN', '#ffe5aa', '900 72px Georgia, serif'],
      [176, 'S T E A K   H O U S E', '#ffb663', 'bold 41px Georgia, serif'],
    ]);
    tile(1, '#6c3429', '#d58d52', [
      [109, 'BUTCHER SHOP', '#ffe1a2', 'bold 76px Georgia, serif'],
      [181, 'F R E S H   C U T S', '#ffca87', 'bold 37px Georgia, serif'],
    ], 'check');
    tile(2, '#a86748', '#f2ce93', [
      [125, 'KANSAS CITY', '#fff1bd', 'bold 88px Georgia, serif'],
    ]);
    tile(3, '#42696b', '#d7ab72', [
      [125, 'SIOUX CITY', '#fff0c9', 'bold 88px Georgia, serif'],
    ]);
    tile(4, '#261d25', '#c98456', [
      [93, 'S T E A K', '#ffbd72', 'bold 48px Georgia, serif'],
      [166, 'H O U S E', '#ffe2a4', 'bold 48px Georgia, serif'],
    ]);
    tile(5, '#dfcf9d', '#a25335', [
      [85, 'R O U T E', '#602d29', 'bold 36px Georgia, serif'],
      [164, '1', '#602d29', '900 106px Georgia, serif'],
    ]);
    return image;
  }

  function buildLots(add) {
    const box = (...p) => add('box', ...p);
    const ellipsoid = (...p) => add('sphere', ...p);
    const column = (...p) => add('cylinder', ...p);
    const plane = (...p) => add('floor', ...p);
    const sign = (...p) => add('face', ...p);
    const shaded = (x, y, z, w, d, strength = .5) =>
      plane(x, y, z, w, 1, d, palette.shadow, -strength);
    const pine = (x, y, z, h) => {
      column(x, y + h * .37, z, h * .09, h * .73, h * .09, '392b39');
      for (let i = 0; i < 4; i++) {
        const w = (1 - i * .18) * h;
        const at = y + h * (.28 + i * .19);
        for (const yaw of [0, PI / 3, 2 * PI / 3]) {
          ellipsoid(x, at, z, w * .72, h * .33, w * .48, ['31434a', '354b52', '41555e', '53646d'][i], 0, yaw);
          ellipsoid(x, at + h * .078, z, w * .66, h * .22, w * .40, ['5b737e', '718b95', '83a0a9', '8da5ae'][i], 0, yaw);
        }
      }
    };
    const board = (x, y, z, width, height, index, color = palette.timber) => {
      box(x, y, z - .055, width + .13, height + .12, .11, color);
      sign(x, y, z + .007, width, height, 1, 'ffffff', 0, 0, 0, 0, index);
    };

    box(0, -.45, 0.0, 28.1, .72, 18.1, palette.edge);
    box(0, -.075, 0.0, 28.0, .20, 18.0, palette.ice);
    box(0, .038, 6.53, 28.1, .085, 4.74, palette.street);
    box(0, .087, 4.18, 28.1, .13, .20, 'c0c7b8');
    box(0, .085, 8.78, 28.1, .10, .10, 'a0988b');
    box(0, .085, 4.43, 28.1, .10, .04, '858b8a');
    box(0, .088, 8.45, 28.1, .10, .04, '757379');
    for (let x = -13; x < 14; x += 2.35) {
      box(x, .085, 6.54, 1.35, .012, .07, palette.roadMark);
    }
    for (let i = 0; i < 53; i++) {
      const x = Math.sin(i * 42.324) * 13.6;
      const z = Math.sin(i * 17.128) * .33 + (i % 2 ? 4.03 : 8.87);
      const width = .24 + ((i * 19) % 13) * .06;
      ellipsoid(x, .07, z, width, .13, .25 + ((i * 13) % 11) * .036, i % 3 ? 'acbec1' : '8aa8b2');
    }
    box(0, .036, -6.4, 24.2, .07, 3.8, '53505a');
    box(11.9, .04, -.65, 2.79, .06, 12.96, '555361');
    for (let x = -11.7; x <= 10.7; x += 2.36) {
      box(x, .080, -7.1, .045, .025, 1.71, 'b5a28a');
    }
    for (let i = 0; i < 21; i++) pine(-13.6 + i * 1.17, .06, -8.45 + Math.sin(i * 2.5) * .21, .67 + (i % 5) * .25);

    for (const z of [-7.8, -5.7, 3.4]) {
      for (const x of [-12.3, 12.9]) {
        column(x, 1.14, z, .077, 2.17, .077, '46515c');
        box(x + .17, 2.2, z, .43, .084, .24, '65717a');
        box(x + .22, 2.15, z, .26, .03, .12, 'ffd99b', 1.09);
        shaded(x + .15, .12, z, 1.80, 1.52, .22);
      }
    }
    for (const x of [-13.2, -11.4, -9.55, -7.7, -5.85, -4, -2.15, -.3, 1.55, 3.4, 5.25, 7.1, 8.95]) {
      column(x, .33, 4.26, .06, .63, .06, '625a53');
    }
    for (const x of [-7.88, 3.28]) {
      box(x, .42, 4.26, 10.6, .091, .11, '767b7c');
      box(x, .36, 4.26, 10.6, .028, .16, '414d57');
    }

    shaded(-1.6, .067, -.77, 20.4, 8.0);
    box(-.98, .14, -.77, 16.99, .25, 7.37, '493734');
    box(-.98, .29, -.77, 16.94, .09, 7.31, 'a36a43');
    for (let i = 0; i < 33; i++) {
      const x = -9.15 + i * .51;
      box(x, .34, -.78, .017, .008, 7.18, i % 3 ? '8b5036' : 'cc9156');
      for (let j = 0; j < 3; j++) {
        box(x + .252, .338, -3.73 + j * 2.33 + (i % 3) * .71, .492, .006, .022, '774631');
      }
    }
    for (const [x, width, color] of [[-5.53, 7.35, '884e3c'], [3.18, 7.12, '476265']]) {
      box(x, .344, -.56, width, .017, 5.83, color);
      for (const z of [-3.35, 2.23]) box(x, .356, z, width - .16, .02, .032, 'd1a068');
      for (const edge of [x - width / 2 + .11, x + width / 2 - .11]) {
        box(edge, .356, -.56, .033, .02, 5.61, 'd1a068');
      }
    }
    for (let j = 0; j < 17; j++) {
      box(-1.22, .347, -3.52 + j * .37, 1.23, .022, .345, j % 2 ? 'a56e56' : '965a47');
    }

    box(-.98, 1.08, -4.31, 17.07, 1.50, .30, palette.stucco);
    box(-.98, 1.91, -4.31, 17.41, .23, .47, palette.rust);
    box(-.98, 2.04, -4.33, 17.49, .085, .49, 'a4b5b9');
    box(-9.51, .83, -.82, .37, 1.12, 7.28, palette.copper);
    box(-9.53, 1.43, -.82, .49, .17, 7.46, palette.rust);
    box(-.89, .57, 2.79, 16.92, .49, .32, palette.copper);
    box(-.89, .84, 2.79, 17.10, .105, .48, palette.trim);
    box(7.46, .69, -.79, .33, .75, 7.20, palette.copper);
    box(7.45, 1.10, -.79, .48, .11, 7.35, palette.trim);
    for (let i = 0; i < 15; i++) {
      const x = -8.8 + i * 1.12;
      box(x, 1.18, -4.136, .84, 1.04, .07, 'b17558');
      box(x, 1.24, -4.079, .75, .87, .044, i % 4 ? 'e4aa72' : 'ebc296', .37);
      box(x, 1.24, -4.045, .035, .87, .027, palette.timber);
      box(x, 1.24, -4.045, .74, .043, .027, palette.timber);
      box(x + .48, 1.16, -4.086, .072, 1.43, .09, palette.darkWood);
      box(x, .725, -4.118, .89, .077, .16, palette.rust);
    }
    for (const x of [-9.49, -6.1, -3.05, .76, 4.0, 7.43]) {
      box(x, .66, 2.93, .14, .73, .14, palette.timber);
      box(x, .986, 2.95, .225, .068, .167, palette.gold);
    }
    for (const x of [-7.65, -5.05, -3.04, .96, 3.55, 6.04]) {
      box(x, .63, 2.966, 1.56, .36, .07, 'f6b26b', .67);
      box(x, .63, 3.01, .033, .36, .03, palette.darkWood);
      box(x, .63, 3.01, 1.55, .033, .03, palette.rust);
    }
    board(-5.45, 1.56, -3.98, 2.43, .49, 2);
    board(3.12, 1.56, -3.98, 2.43, .49, 3);

    for (const [i, p] of positions.entries()) {
      const [x, , z] = p;
      const size = [2, 4, 6][i % 3];
      const width = .84 + (size - 2) * .13;
      shaded(x, .369, z, width + .84, 2.08, .48);
      for (const dir of [-1, 1]) {
        const zz = z + dir * .72;
        box(x, .48, zz, width + .25, .25, .44, palette.darkWood);
        box(x, .65, zz, width + .30, .15, .43, i < 3 ? palette.seat : palette.tealSeat);
        box(x, .85, zz + dir * .19, width + .30, .45, .16, i < 3 ? palette.booth : palette.teal);
        box(x, 1.08, zz + dir * .19, width + .32, .095, .19, i < 3 ? '9b5350' : '72918b');
        for (let tuft = -.40; tuft < .49; tuft += .27) {
          box(x + tuft * width, .89, zz + dir * .104, .013, .30, .012, i < 3 ? '6e3539' : '39565d');
        }
      }
      column(x, .57, z, .17, .52, .18, palette.timber);
      column(x, .392, z, .58, .067, .54, palette.darkWood);
      box(x, .845, z, width + .15, .12, .86, palette.timber);
      box(x, .914, z, width + .19, .058, .88, 'dfb282');
      for (const dir of [-1, 1]) {
        box(x + .10, .950, z + dir * .25, width * .84, .012, .24, 'ecd9a8');
        box(x + .10, .958, z + dir * .25, width * .53, .007, .13, 'cfa769');
      }
      column(x - .08, .994, z, .095, .08, .095, '944543');
      column(x - .08, 1.045, z, .025, .029, .025, 'ffdb8a', .94);
      column(x + .10, .992, z, .056, .079, .056, 'bdc0a5');
      column(x + .18, .992, z, .054, .075, .054, '6d4131');
    }

    box(-1.13, .075, 3.10, 5.28, .12, 2.04, '8b8781');
    for (const z of [2.6, 2.92, 3.24, 3.58, 3.91]) {
      box(-1.11, .141, z, 5.13, .012, .03, 'afa48e');
    }
    box(-1.08, .22, 3.31, 2.25, .15, .78, palette.rust);
    box(-1.08, .31, 3.30, 1.93, .052, .73, '9c3e3f');
    for (const x of [-2.73, -1.84, -.37, .51]) {
      box(x, 1.27, 3.24, .12, 2.02, .19, '4b3030');
      box(x, .27, 3.28, .26, .22, .26, palette.copper);
      box(x, 2.06, 3.35, .23, .15, .24, palette.brass);
    }
    for (const x of [-2.28, .07]) {
      box(x, 1.25, 3.22, .79, 1.69, .08, 'ffbc73', .75);
      box(x, 1.25, 3.27, .033, 1.69, .03, '4b3232');
      box(x, .86, 3.27, .79, .041, .03, '63352e');
      box(x, 1.75, 3.27, .79, .041, .03, '63352e');
    }
    box(-1.1, 2.22, 3.09, 3.70, .191, 1.43, palette.timber);
    box(-1.1, 2.363, 3.08, 3.83, .093, 1.47, palette.rust);
    box(-1.1, 2.424, 2.97, 3.76, .043, 1.25, '9d9c95');
    board(-1.1, 2.48, 3.84, 3.46, .78, 0);
    for (let i = 0; i < 12; i++) {
      ellipsoid(-2.77 + i * .30, 2.06, 3.825, .065, .06, .065, palette.lamp, .94);
    }
    box(-1.17, .731, 2.29, .57, .75, .39, '6b3d37');
    box(-1.17, 1.127, 2.29, .59, .075, .44, palette.trim);
    column(-1.19, 1.23, 2.38, .031, .18, .031, '35333b');
    ellipsoid(-1.19, 1.33, 2.39, .097, .075, .083, '434852');

    for (const x of [-10.15, 8.9]) {
      shaded(x, .082, -1.1, 5.50, 7.51, .42);
      box(x, .89, -1.26, x > 0 ? 3.64 : 2.38, 1.66, 5.25, x > 0 ? '9c6552' : '79433d');
      box(x, 1.75, -1.26, x > 0 ? 3.85 : 2.65, .16, 5.52, palette.rust);
      box(x, 1.86, -1.26, x > 0 ? 3.91 : 2.73, .074, 5.56, 'acb5ad');
    }
    box(-10.35, 2.35, -1.62, .62, 1.07, .60, '75483f');
    box(-10.35, 2.92, -1.62, .73, .087, .72, '777d7f');
    box(-10.35, 2.973, -1.62, .45, .026, .40, '383145');
    for (let i = 0; i < 6; i++) {
      box(-10.35, 2.10 + i * .14, -1.301, .61, .026, .023, '9e6557');
    }
    box(8.9, 1.08, 1.42, 3.44, 1.28, .10, 'ffc476', .67);
    for (let i = 0; i < 5; i++) {
      const x = 7.21 + i * .82;
      box(x, 1.08, 1.49, .052, 1.30, .068, palette.timber);
    }
    box(8.9, .68, 1.50, 3.43, .088, .06, '6c3c34');
    for (let i = 0; i < 8; i++) {
      const x = 7.60 + i * .40;
      const y = i % 2 ? 1.33 : 1.22;
      column(x, y + .10, 1.485, .022, .18, .022, '6b312a');
      ellipsoid(x, y -.052, 1.50, .147, .30, .056, i % 3 ? 'b95247' : 'c65d58', .56, 0, 0, .47);
    }
    const stripe = .248;
    for (let i = 0; i < 14; i++) {
      box(7.28 + i * stripe, 1.78, 1.55, stripe, .093, .59, i % 2 ? 'd5b089' : '983b3c', .03, 0, .43);
    }
    board(8.9, 1.98, 1.80, 3.20, .55, 1);
    box(8.91, .075, 2.10, 3.91, .118, 1.37, '949385');
    for (const x of [7.55, 9.99]) {
      box(x, .252, 1.88, .51, .37, .45, '8b6949');
      box(x, .472, 1.88, .52, .071, .51, 'b69463');
      for (let j = 0; j < 3; j++) {
        ellipsoid(x - .16 + j * .16, .544, 1.88, .12, .12, .115, 'a96449');
      }
    }
    board(11.45, 1.39, 3.65, .49, .65, 5, '87847c');
    column(11.45, .62, 3.59, .050, 1.26, .067, '777c7b');

    const cx = -10.52, cz = 3.30;
    shaded(cx, .10, cz, 2.40, 1.8, .58);
    column(cx, .21, cz, 1.11, .38, .98, '5e5050');
    box(cx, 2.50, cz, .245, 4.72, .28, '7e5748');
    const cactusSegment = (x, y, w, h) => {
      box(x, y, cz, w, h, .38, '6c4542');
      box(x, y, cz + .217, w * .72, h, .06, 'be5d43', .45);
      box(x - .053, y, cz + .248, w * .26, h, .025, 'ffa153', 1.43);
      box(x + .043, y, cz + .256, w * .24, h, .018, 'ffd47d', 1.37);
    };
    cactusSegment(cx, 4.1, .38, 4.20);
    ellipsoid(cx, 6.185, cz + .154, .38, .27, .28, 'ffd984', 1.19);
    for (const [dx, h, y] of [[-.91, 1.25, 4.27], [.90, 1.57, 4.84]]) {
      cactusSegment(cx + dx, y + h / 2, .28, h);
      cactusSegment(cx + dx / 2, y, Math.abs(dx), .22);
      ellipsoid(cx + dx, y + h, cz + .17, .27, .22, .25, 'ffd08a', 1.22);
    }
    board(cx, 2.69, cz + .38, 1.77, .77, 4, '99735a');
    for (let i = 0; i < 9; i++) {
      ellipsoid(cx - .83 + i * .208, 2.24, cz + .452, .062, .062, .062, palette.lamp, 1.27);
    }

    const cow = (x, z, scale, facing = 1) => {
      shaded(x, .094, z, 1.52 * scale, .85 * scale, .52);
      box(x, .13, z, 1.21 * scale, .15, .60 * scale, '76898e');
      const lump = (dx, dy, dz, sx, sy, sz, color, pitch = 0) =>
        ellipsoid(x + dx * scale * facing, .20 + dy * scale, z + dz * scale,
          sx * scale, sy * scale, sz * scale, color, 0, 0, 0, pitch * facing);
      lump(0, .53, 0, 1.19, .61, .52, palette.cow);
      lump(.47, .54, .005, .53, .60, .49, palette.cow, -.18);
      lump(.68, .64, .014, .41, .41, .38, palette.cow, -.19);
      lump(.832, .587, .016, .31, .213, .301, 'bc9b86');
      lump(-.176, .624, .228, .54, .42, .105, palette.spots, .11);
      lump(.214, .526, .251, .23, .27, .056, palette.spots, -.30);
      lump(.465, .66, .185, .20, .27, .080, palette.spots, -.2);
      lump(.709, .746, .161, .052, .054, .018, '2e2525');
      lump(.592, .80, .16, .21, .077, .13, palette.cow, .21);
      lump(.592, .80, -.15, .21, .077, .13, palette.cow, .21);
      for (const dx of [-.36, .35]) {
        for (const dz of [-.15, .15]) {
          lump(dx, .249, dz, .132, .43, .129, palette.cow, dx * -.21);
          lump(dx - .009, .075, dz, .161, .10, .144, '5c4945');
        }
      }
      lump(-.52, .45, -.074, .09, .44, .085, palette.spots, -.26);
    };
    cow(-7.75, 3.70, .93, 1);
    cow(-5.94, 3.66, .79, 1);
    cow(2.16, 3.68, .86, -1);
    cow(4.07, 3.68, .69, -1);

    for (const [i, x] of [-9.70, -7.36, -5.02, -.30, 4.45, 6.76].entries()) {
      vehicle(add, x, i % 2 ? -6.98 : -7.10, i % 3 ? PI / 2 : -PI / 2,
        ['806380', '6e8f86', 'aa654c', 'ccc2a1', '596876', '89494d'][i], false, .76 + (i % 3) * .08);
    }

    vehicle(add, 11.8, -4.23, PI * .50, '32313a', false, 1.02);
    person(add, -1.18, .32, 1.91, .92, .13, false, 0, 5, '42333c');
  }

  function vehicle(add, x, z, heading, paint, moving, s = 1) {
    const c = Math.cos(heading), d = Math.sin(heading);
    const part = (shape, dx, dy, dz, w, h, depth, color, glow = 0, ax = 0, az = 0) => {
      add(shape, x + s * (dx * c + dz * d), dy * s,
        z + s * (dz * c - dx * d), w * s, h * s, depth * s, color, glow, heading, ax, az);
    };
    part('floor', 0, .103, 0, 3.01, 1, 1.4, '111924', -.72);
    part('box', 0, .38, 0, 2.61, .455, .92, paint);
    part('box', .01, .555, 0, 2.64, .087, .95, paint);
    part('box', -.16, .656, 0, 1.31, .234, .78, '637380');
    part('box', -.30, .804, 0, .94, .103, .81, paint);
    part('box', .378, .676, 0, .052, .300, .784, '8d9b9f', .08, 0, .49);
    part('box', -.759, .677, 0, .051, .30, .782, '7d8895', .04, 0, -.42);
    part('box', -.123, .687, 0, .10, .251, .82, paint);
    part('box', -.26, .436, .475, .14, .038, .022, 'd4c3a6');
    part('box', 1.344, .236, 0, .106, .102, .962, '8d9296');
    part('box', -1.343, .232, 0, .10, .099, .950, '99959b');
    part('box', 1.324, .389, 0, .044, .147, .66, '5c6570');
    for (const side of [-1, 1]) {
      part('box', 1.333, .446, side * .348, .051, .116, .170, moving ? 'ffdc92' : 'd5cbac', moving ? 1.05 : .09);
      part('box', -1.334, .452, side * .349, .064, .113, .143, 'db5748', moving ? 1.05 : .18);
      for (const dx of [-.83, .84]) {
        part('cylinder', dx, .257, side * .466, .44, .145, .44, '24222c', 0, PI / 2);
        part('cylinder', dx, .257, side * .547, .21, .041, .21, 'b1afb0', 0, PI / 2);
      }
    }
  }

  function person(add, x, y, z, scale, look, stationary, t, style = 0, outfit) {
    const colors = ['a35652', '617474', '746389', 'c78d56', 'bb7c70', '7d624e'];
    const skins = ['d4916d', 'a3654d', 'ddb18a', 'd1a585', 'bd7c5c'];
    const hair = ['38252d', '4d302b', '795341', '332d39', '926b43'];
    const skin = skins[(style * 3) % skins.length];
    const top = outfit ?? colors[style % colors.length];
    const c = Math.cos(look), s = Math.sin(look);
    const wiggle = stationary ? 0 : Math.sin(t * 4 + style) * .035;
    const part = (shape, dx, dy, dz, w, h, dp, color, glow = 0, rz = 0) =>
      add(shape, x + scale * (dx * c + dz * s), y + dy * scale,
        z + scale * (dz * c - dx * s), w * scale, h * scale, dp * scale, color, glow, look, 0, rz);
    part('floor', 0, .01, 0, .57, 1, .47, '241f2a', -.56);
    if (!stationary) {
      for (const side of [-1, 1]) {
        part('box', side * .10, .23, side * wiggle, .111, .35, .132, '36303d');
        part('box', side * .10, .06, .05 + side * wiggle, .13, .082, .218, '2b242b');
      }
    }
    const body = stationary ? .30 : .57;
    part('sphere', 0, body, wiggle, .399, .454, .277, top);
    part('box', 0, body + .091, .129 + wiggle, .112, .228, .025, 'e0b997');
    for (const side of [-1, 1]) {
      part('sphere', side * .205, body - .009, .013 - side * wiggle, .13, .348, .146, top, 0, side * .15);
      part('sphere', side * .229, body - .177, .02 - side * wiggle, .099, .106, .102, skin);
    }
    part('sphere', 0, body + .355, .021 + wiggle, .251, .308, .244, skin);
    const beehive = [1, 4].includes(style % 6);
    part('sphere', 0, body + (beehive ? .478 : .46), -.014 + wiggle, .276, beehive ? .345 : .194, .280, hair[style % hair.length]);
    part('sphere', 0, body + .35, .133 + wiggle, .077, .082, .075, skin);
    if (style % 4 === 0) {
      part('box', 0, body + .475, .009 + wiggle, .325, .027, .318, '5c3c35');
      part('sphere', 0, body + .522, -.01 + wiggle, .249, .158, .254, '694948');
    }
  }

  function buildMotion(add, state, t) {
    const arrivals = state.phase === 'title' ? [{size: 4}, {size: 2}, {size: 5}] : state.queue ?? [];
    let personIndex = 0;
    for (const [index, group] of arrivals.entries()) {
      const count = Math.min(16 - personIndex, Math.max(1, Math.min(3, group.size)));
      for (let member = 0; member < count; member++) {
        const x = -2.85 + (personIndex % 8) * .60;
        const z = 3.55 + .385 * Math.floor(personIndex / 8) + (personIndex % 2) * .13;
        const style = (group.look ?? index) + member;
        const scale = (style % 4 === 2 ? .66 : .90) + (member % 3) * .06;
        person(add, x, .18, z, scale, -.68 + (style % 3) * .48, false, t, style);
        personIndex++;
      }
    }
    if (!state.lotChoice) {
      // The suited regulars leave their car when the host settles the parking-lot encounter.
      person(add, 11.04, .075, -3.79, .98, .60, false, 0, 6, '383340');
      person(add, 10.92, .075, -2.95, .92, 2.55, false, 0, 9, '56505c');
    }
    for (const [i, table] of (state.tables ?? []).entries()) {
      const id = Number.isInteger(table.id) ? table.id : i;
      if (!positions[id]) continue;
      const [x, , z] = positions[id];
      if (table.party) {
        for (let p = 0; p < Math.min(6, table.party.size); p++) {
          const side = p % 2 ? 1 : -1;
          const across = Math.floor(p / 2);
          person(add, x + across * .36 - Math.floor((table.party.size - 1) / 2) * .18,
            .68, z + side * .62, .72, side === 1 ? PI : 0, true, t, (table.party.look ?? id * 2) + p);
        }
      }
      if (id === state.selectedTable) {
        for (const side of [-1, 1]) {
          add('box', x + side * .96, .383, z, .028, .025, 1.82, 'ffd884', .93);
          add('box', x, .384, z + side * .91, 1.94, .025, .028, 'ffd884', .93);
        }
      }
    }

    for (let i = 0; i < 3; i++) {
      const x = -13.6 + ((27.2 + t * 1.95 + i * 8.9) % 27.2);
      if (i === 1) {
        vehicle(add, -x, 7.47, PI, '6a807c', true, .92);
      } else {
        vehicle(add, x, 5.68, 0, i === 0 ? 'a3654d' : '746282', true, .91);
      }
    }
  }

  function createDiorama(canvas) {
    const gl = canvas.getContext('webgl2', {antialias: true, alpha: true, premultipliedAlpha: false});
    if (!gl) throw new Error('WebGL2 is unavailable');
    const program = gl.createProgram();
    const shaders = [];
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
      }
      gl.attachShader(program, shader);
      shaders.push(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    for (const shader of shaders) gl.deleteShader(shader);
    const uniforms = {};
    for (const name of ['Center', 'Right', 'Up', 'Eye', 'Scale', 'Signs']) {
      uniforms[name] = gl.getUniformLocation(program, 'u' + name);
    }

    const makeBatch = () => ({box: [], sphere: [], cylinder: [], face: [], floor: []});
    const staticItems = makeBatch();
    const movingItems = makeBatch();
    const translucent = makeBatch();
    const colorCache = new Map();
    const addTo = (batch, shape, x, y, z, sx, sy, sz, color, glow = 0, yaw = 0, pitch = 0, roll = 0, decal = -1) => {
      if (!colorCache.has(color)) colorCache.set(color, rgb(color));
      batch[shape].push(x, y, z, sx, sy, sz, pitch, yaw, roll, ...colorCache.get(color), glow, decal);
    };
    const addStatic = (shape, ...args) => addTo(args[7] < 0 ? translucent : staticItems, shape, ...args);
    buildLots(addStatic);
    const mesh = {};
    const stride = 14 * 4;
    for (const [name, data] of Object.entries(toolShapes())) {
      const vertices = gl.createBuffer();
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      for (const [i, count, offset] of [[0, 3, 0], [1, 3, 3], [2, 2, 6]]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, count, gl.FLOAT, false, 32, offset * 4);
      }
      const buffers = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()];
      mesh[name] = {vao, vertices, buffers, count: data.length / 8};
      for (const [i, batch] of [staticItems, translucent].entries()) {
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(batch[name]), gl.STATIC_DRAW);
      }
    }

    const signs = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, signs);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, makeSigns());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);

    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const unit = v => {
      const n = Math.hypot(...v);
      return v.map(num => num / n);
    };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const eye = unit([7.2, 15.8, 23.6]);
    const right = unit([eye[2], 0, -eye[0]]);
    const up = cross(eye, right);
    const center = [-.20, .88, -.15];
    const scale = [1 / 14.3, 1 / 8.1];
    const project = p => {
      const v = p.map((value, i) => value - center[i]);
      const x = .5 + dot(v, right) * scale[0] * .5;
      const y = .5 - dot(v, up) * scale[1] * .5;
      return {x, y, visible: x >= 0 && x <= 1 && y >= 0 && y <= 1};
    };
    const drawBatch = (batch, index) => {
      for (const [name, list] of Object.entries(batch)) {
        if (list.length === 0) continue;
        const item = mesh[name];
        gl.bindVertexArray(item.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, item.buffers[index]);
        if (index === 2) {
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
        }
        for (const [i, count, offset] of [[3, 3, 0], [4, 3, 3], [5, 3, 6], [6, 4, 9], [7, 1, 13]]) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, count, gl.FLOAT, false, stride, offset * 4);
          gl.vertexAttribDivisor(i, 1);
        }
        gl.drawArraysInstanced(gl.TRIANGLES, 0, item.count, list.length / 14);
      }
    };

    const dynamicAlpha = makeBatch();
    const addMotion = (shape, ...args) => addTo(args[7] < 0 ? dynamicAlpha : movingItems, shape, ...args);
    const snow = Array.from({length: 68}, (_, i) => [
      (Math.sin(i * 18.24) + Math.sin(i * 6.13)) * 7.1,
      (Math.sin(i * 3.37) + 1) * 3.7,
      Math.sin(i * 21.46) * 8.0,
      .016 + (i % 5) * .012,
    ]);
    const glow = (x, y, z, width, height, color) =>
      addTo(dynamicAlpha, 'face', x, y, z, width, height, 1, color, -6, .296, -.56);

    let lastFrame = null;
    let sceneTime = 0;
    function draw(state = {}, seconds = 0) {
      if (lastFrame !== null && !state.reducedMotion && state.phase !== 'paused') {
        sceneTime += Math.min(.10, Math.max(0, seconds - lastFrame));
      }
      lastFrame = seconds;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.65);
      const w = Math.max(1, Math.round(canvas.clientWidth * pixelRatio));
      const h = Math.max(1, Math.round(canvas.clientHeight * pixelRatio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const aspect = w / h;
      const extent = Math.max(14.65, 6.9 * aspect);
      scale[0] = 1 / extent;
      scale[1] = aspect / extent;
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform3fv(uniforms.Center, center);
      gl.uniform3fv(uniforms.Right, right);
      gl.uniform3fv(uniforms.Up, up);
      gl.uniform3fv(uniforms.Eye, eye);
      gl.uniform2fv(uniforms.Scale, scale);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, signs);
      gl.uniform1i(uniforms.Signs, 0);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.BLEND);
      for (const batch of [movingItems, dynamicAlpha]) {
        for (const values of Object.values(batch)) values.length = 0;
      }
      const softTime = state.reducedMotion ? 0 : sceneTime;
      buildMotion(addMotion, state, softTime);
      for (const [i, flake] of snow.entries()) {
        const [x, y, z, r] = flake;
        addTo(movingItems, 'sphere', x + Math.sin(softTime * .43 + i * 1.4) * .37,
          (10 + y - (softTime * (.22 + (i % 3) * .09)) % 10) % 10,
          z, r, r, r, i % 3 ? 'c1c8c8' : 'a3b5c9', .24);
      }
      for (let i = 0; i < 6; i++) {
        const drift = (softTime * .54 + i * .73) % 4.4;
        addTo(dynamicAlpha, 'face', -10.34 + drift * .28, 3.04 + drift * .43, -1.59,
          .35 + drift * .11, .32 + drift * .11, 1, '9d8c9a', -.17, .296, -.56);
      }
      drawBatch(staticItems, 0);
      drawBatch(movingItems, 2);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      drawBatch(translucent, 1);
      drawBatch(dynamicAlpha, 2);
      for (const values of Object.values(dynamicAlpha)) values.length = 0;
      glow(-10.49, 5.56, 3.71, 4.48, 4.95, 'ff8d51');
      glow(-10.49, 2.58, 3.81, 3.9, 2.8, 'f5a557');
      glow(-1.1, 1.32, 3.64, 5.2, 3.8, 'f5a956');
      glow(8.88, 1.39, 1.97, 4.05, 2.7, 'f0a85d');
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      drawBatch(dynamicAlpha, 2);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function dispose() {
      for (const item of Object.values(mesh)) {
        gl.deleteVertexArray(item.vao);
        gl.deleteBuffer(item.vertices);
        for (const buffer of item.buffers) gl.deleteBuffer(buffer);
      }
      gl.deleteProgram(program);
      gl.deleteTexture(signs);
    }
    return {draw, project, tablePositions: positions, signPositions, dispose};
  }

  window.createDiorama = createDiorama;
})();
