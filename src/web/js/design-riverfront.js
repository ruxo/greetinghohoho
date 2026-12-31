/* Chao Phraya at dusk, with separate cutouts for the skyline, quay, ferry and lamps. */
(function (G) {
  "use strict";
  const { W, H } = G.designs;
  const skyURL = new URL("../art/riverfront-sky.jpg", document.currentScript.src).href;
  const gold = "#efbc6d", light = "#ffdb96", lamp = "#fff1b8", blueLight = "#9cbfe3";
  let nextID = 0;

  const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${body}</svg>`;
  const cut = (body) => `<g stroke="#dbbf9d" stroke-width="1.5" stroke-linejoin="round" paint-order="stroke">${body}</g>`;
  const n = (value) => value.toFixed(1);

  function random(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function gradient(id, stops) {
    const colors = stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join("");
    return `<linearGradient id="${id}" x2="0" y2="100%">${colors}</linearGradient>`;
  }

  function horizon(width, base, heights, seed) {
    const rand = random(seed);
    let art = "";
    const span = width / heights.length;
    heights.forEach((height, i) => {
      const x = i * span + 1, top = base - height;
      const color = ["#21314a", "#2e3b54", "#3d4861"][i % 3];
      art += `<path d="M${n(x)} ${base}V${top + 3}h4v-3h${n(span - 7)}v${height}Z" fill="${color}"/>`;
      for (let row = top + 7; row < base - 4; row += 5) {
        for (let col = x + 4; col < x + span - 4; col += 5) {
          if (rand() < 0.36) art += `<rect x="${n(col)}" y="${row}" width="1.8" height="1.3" fill="${rand() < 0.7 ? "#c69d72" : "#8eabc4"}"/>`;
        }
      }
    });
    return art;
  }

  function tower(x, base, width, height, seed) {
    const rand = random(seed);
    const top = base - height;
    let art =
      `<path d="M${x} ${base}V${top + 13}l${n(width * .16)} -6v-7l${n(width * .61)} 8  ${n(width * .23)} 12V${base}Z" fill="#142238"/>` +
      `<path d="M${n(x + width * .76)} ${top + 8}l${n(width * .24)} 12V${base}h-${n(width * .24)}Z" fill="#4d3f42"/>` +
      `<path d="M${n(x + width * .76)} ${top + 10}V${base - 3}" fill="none" stroke="${gold}" stroke-width="2.8"/>`;
    for (let row = top + 21; row < base - 8; row += 6) {
      art += `<path d="M${x + 3} ${row}h${n(width * .7)}l${n(width * .23)} 2" fill="none" stroke="#536980" stroke-width="1"/>`;
      for (let col = x + 5; col < x + width - 8; col += 6) {
        const lit = rand();
        if (lit > 0.48) art += `<rect x="${col}" y="${row - 3}" width="3.4" height="2" fill="${lit > 0.89 ? light : lit > 0.67 ? "#c79563" : "#45607c"}"/>`;
      }
    }
    return art + `<path d="M${x + 3} ${top + 16}V${base} M${n(x + width * .48)} ${top + 16}V${base}" fill="none" stroke="#7993ae" stroke-width=".8" opacity=".65"/>`;
  }

  function waterfront(prefix) {
    return `<defs>${gradient(prefix + "-quay", [[0, "#485268"], [.45, "#272f43"], [1, "#141d2e"]])}</defs>` + cut(
      `<path d="M3 112V45L35 33 100 38 161 17 214 14 208 53 223 63 226 112Z" fill="url(#${prefix}-quay)"/>` +
      `<path d="M3 47L68 43 161 17 214 15 205 22 160 26 70 63 3 67Z" fill="#b7946e"/>
      <path d="M8 78L71 62 149 45 212 37M8 93L75 80 157 64 218 56M10 103L84 93 168 83 219 75" stroke="${light}" stroke-width="2.1" fill="none"/>
      <path d="M119 55L177 33 198 30 190 66 120 80Z" fill="#182a3e" stroke="${gold}"/>
      <path d="M128 56L125 76M139 52L136 73M151 47L148 70M163 41L159 68M175 37L168 66M187 34L178 64" stroke="#9c8276" stroke-width="1"/>
      <path d="M3 106H226V116H3Z" fill="#202837"/><path d="M5 108H224" stroke="${gold}" stroke-width="1.6"/>` +
      Array.from({ length: 29 }, (_, i) => {
        const x = 9 + i * 7.4, y = 101 - Math.floor(i / 7) * 3;
        return `<rect x="${n(x)}" y="${y}" width="${i % 4 === 0 ? 4.4 : 2.8}" height="2.8" fill="${i % 5 === 0 ? blueLight : light}"/>`;
      }).join("")
    );
  }

  function boat() {
    return cut(`
      <path d="M5 51 26 55 45 49 152 46 189 37 181 55 158 67 29 70 14 63Z" fill="#172237"/>
      <path d="M10 54Q54 62 145 51L187 40 181 47 148 60Q83 70 22 64Z" fill="#31556b"/>
      <path d="M25 51 42 28 135 23 157 31 162 47Z" fill="#624e4b"/>
      <path d="M19 29Q52 25 82 9 97 16 134 15L159 28 142 31 47 33Z" fill="#12364a"/>
      <path d="M18 28Q53 26 82 9 99 17 133 15L157 27M34 49Q91 45 159 43M20 60Q86 66 170 50" fill="none" stroke="${light}" stroke-width="2.9"/>
      <path d="M76 9l6-6 6 6" fill="none" stroke="${gold}" stroke-width="1.8"/>
      <path d="M147 22L151 7 168 12 150 16" fill="#b73e43" stroke="${gold}"/>` +
      Array.from({ length: 12 }, (_, i) => `<path d="M${42 + i * 8} ${34 - i * .26}h5l1 9h-6Z" fill="${i % 3 === 0 ? lamp : light}"/>`).join("") +
      `<path d="M29 70Q85 76 143 68 M57 77q63 2 111-13" stroke="${blueLight}" stroke-width="2" fill="none" opacity=".8"/>`
    );
  }

  function lantern(cx, y, size) {
    return `<g transform="translate(${cx} ${y}) scale(${size})">
      <path d="M0 -17V-4M-19 8 -11 3 -6-4H6l5 7 8 5M-17 34Q-15 53 0 57Q15 53 17 34M0 51V62" fill="#2d282c" stroke="${gold}" stroke-width="1.8"/>
      <path d="M-18 9 -14 39 0 46 14 39 18 9 0 5Z" fill="#694b39"/>
      <path d="M-14 12 -11 37 -2 41V10Z" fill="${light}"/>
      <path d="M2 10V41l9-4 3-25Z" fill="${lamp}"/>
      <path d="M-8 15V32M7 14V34" stroke="#fff8dd" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M-19 8 0 3 19 8M-14 40 0 46 14 40" fill="none" stroke="${gold}" stroke-width="2"/>
      <circle cy="-16" r="3" fill="${gold}"/>
    </g>`;
  }

  function promenade() {
    return cut(`
      <path d="M0 202 176 193V217H0Z" fill="#2a3344"/>
      <path d="M0 207 176 198M4 215 174 206" fill="none" stroke="#8c6b51" stroke-width="1.6"/>
      <path d="M117 204 123 30 129 28 134 203Z" fill="#4b3832"/>
      <path d="M125 34C113 9 73 11 67 54M128 31Q142 5 158 37M124 115Q107 86 81 103" fill="none" stroke="#503c32" stroke-width="7" stroke-linecap="round"/>
      <path d="M122 196 129 80M123 32C108 12 79 15 69 50" fill="none" stroke="${gold}" stroke-width="1.8"/>
      <circle cx="125" cy="91" r="5" fill="${gold}"/><path d="M117 200h20l5 13h-31Z" fill="#584033"/>
      <path d="M15 203V165m20 36v-35m21 34v-34m19 31v-30M0 166l87-2v5L0 172Z" fill="#4a4039" stroke="${gold}" stroke-width="2.6"/>` +
      lantern(67, 56, .95) + lantern(156, 43, 1.02) + lantern(82, 106, .58)
    );
  }

  function river(prefix) {
    const rand = random(42);
    let ripples = "";
    for (let i = 0; i < 230; i++) {
      const y = 6 + rand() * (H - 13), x = rand() * W;
      const run = (4 + rand() * 27) * (0.35 + y / H), bend = rand() * 3 - 1.5;
      const color = i % 4 === 0 ? "#80a7ca" : i % 3 === 0 ? "#497f98" : "#254b6e";
      ripples += `<path d="M${n(x)} ${n(y)}q${n(run * .45)} ${n(bend)} ${n(run)} 0" fill="none" stroke="${color}" stroke-width="${n(.6 + rand() * 1.4)}" opacity="${n(.22 + rand() * .48)}"/>`;
    }
    const reflections = [[80, 5, 157, 27], [154, 12, 143, 20], [235, 238, 96, 39], [437, 276, 102, 50]];
    for (const [x, from, length, width] of reflections) {
      for (let i = 0; i < 23; i++) {
        const y = from + i * length / 23, spread = width * (.28 + .72 * i / 23);
        const start = x + (rand() - .5) * spread, run = 3 + rand() * spread * .55;
        const color = i % 5 === 0 ? light : i % 3 === 0 ? gold : "#b98564";
        ripples += `<path d="M${n(start)} ${n(y)}h${n(run)}" fill="none" stroke="${color}" stroke-linecap="round" stroke-width="${n(.8 + rand() * 2)}" opacity="${n(.25 + rand() * .7)}"/>`;
      }
    }
    return svg(W, H, `<defs>${gradient(prefix + "-water", [[0, "#304d75"], [.44, "#254967"], [1, "#142940"]])}</defs>
      <rect width="${W}" height="${H}" fill="url(#${prefix}-water)"/>${ripples}
      <path d="M0 8Q150-5 255 6T520 4V0H0Z" fill="#233246"/>`);
  }

  function riverfront() {
    const prefix = "riverfront-" + ++nextID;
    const sky = (height) => `<rect width="${W}" height="${height}" fill="#273b60"/><image href="${skyURL}" width="${W}" height="${height}" preserveAspectRatio="xMidYMid slice"/>`;
    const distant = horizon(W, 88, [50, 33, 48, 67, 90, 70, 59, 34, 46, 36, 58, 48, 30, 38, 28, 41, 61, 50, 71, 82, 61, 52, 42], 31);
    const towers = tower(17, 228, 62, 209, 43) + tower(86, 228, 54, 182, 29) + tower(140, 228, 40, 131, 71);
    const ferry = boat();
    const pier = promenade();
    const thumbnail = svg(W, 300, sky(300) +
      `<g transform="translate(0 132)">${distant}</g>
      <g transform="translate(86 27) scale(.84)">${towers}</g>
      <g transform="translate(0 129) scale(.88)">${waterfront(prefix + "-thumb")}</g>
      <path d="M0 230Q190 220 319 226T520 214V300H0Z" fill="#2b4867"/>
      <path d="M26 245h70m-18 10h68m-24 19h54m82 4h87m-128 13h64m91-53h61m-67 22h76" fill="none" stroke="${gold}" stroke-width="2" opacity=".68"/>
      <path d="M9 275h63m133-32h64m74 40h48" fill="none" stroke="${blueLight}" opacity=".65"/>
      <g transform="translate(203 221) scale(.64)">${ferry}</g>
      <g transform="translate(365 116) scale(.85)">${pier}</g>`);
    const backdrop = svg(W, H, sky(H) +
      `<path d="M0 325 46 318 84 330 122 314 155 325 192 312 221 324 266 308 295 319 325 309 367 320 399 302 432 318 474 307 520 312V380H0Z" fill="#485370" opacity=".7"/>
      <g transform="translate(0 295)">${distant}</g><path d="M0 369Q177 371 272 368T520 367" fill="none" stroke="#d3aa81" opacity=".7"/>`);
    const cover = svg(W, H, sky(H) +
      `<defs>${gradient(prefix + "-cover", [[0, "#122240"], [.49, "#10223a"], [1, "#162b42"]])}</defs>
      <rect width="520" height="380" fill="url(#${prefix}-cover)" opacity=".56"/>
      <g transform="translate(21 134) scale(.68)" opacity=".87">${towers}</g>
      <g transform="translate(373 127) scale(.78)" opacity=".95">${pier}</g>
      <path d="M0 284Q111 301 236 293T520 285V380H0Z" fill="#1b3651" opacity=".85"/>
      <path d="M46 344q155-20 392-8m-277 28q124-12 225-4m-322-41q54 3 112-2" fill="none" stroke="#6995b0" opacity=".5"/>
      <g transform="translate(186 274) scale(.79)">${ferry}</g>
      <path d="M219 136q20-12 41 0t41 0m-65 11q12-7 24 0t24 0" fill="none" stroke="${gold}" stroke-width="2.1" stroke-linecap="round"/>
      <rect x="14" y="14" width="492" height="352" rx="15" fill="none" stroke="${gold}" stroke-width="2"/>
      <rect x="21" y="21" width="478" height="338" rx="11" fill="none" stroke="#b78c60" stroke-width=".8"/>`);
    return {
      id: "riverfront",
      palette: { ink: "#20324b" },
      thumbnail, backdrop, floor: river(prefix), cover, coverInk: "#fff0c9", yearRise: 124,
      layers: [
        { x: 260, d: 34, w: 520, h: 92, svg: svg(520, 92, cut(distant + `<path d="M0 84H520V92H0Z" fill="#233345"/><path d="M0 86H520" stroke="${gold}" opacity=".65"/>`)) },
        { x: 133, d: 88, w: 188, h: 230, svg: svg(188, 230, cut(towers + `<path d="M10 219H183V230H10Z" fill="#293348"/><path d="M13 223H179" stroke="${gold}"/>`)) },
        { x: 114, d: 142, w: 228, h: 116, svg: svg(228, 116, waterfront(prefix)) },
        { x: 227, d: 227, w: 192, h: 80, svg: svg(192, 80, ferry) },
        { x: 426, d: 276, w: 176, h: 217, svg: svg(176, 217, pier) },
      ],
    };
  }

  G.designs.add("riverfront", riverfront);
})(window.Greeting = window.Greeting || {});
