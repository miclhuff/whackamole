"use strict";

function drawSquishy(canvas, shape, color, texture, charms = []) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const [main, light, shadow, edge] = color.colors;
  const path = new Path2D(shape.outline);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / 200, canvas.height / 160);
  const body = ctx.createLinearGradient(30, 12, 158, 149);
  body.addColorStop(0, light);
  body.addColorStop(.54, main);
  body.addColorStop(1, shadow);
  ctx.fillStyle = body;
  ctx.fill(path);

  ctx.save();
  ctx.clip(path);
  const shine = ctx.createRadialGradient(57, 44, 3, 57, 44, 80);
  const matte = texture && ["clay", "foam", "fuzzy"].includes(texture.id);
  shine.addColorStop(0, matte ? "#fffdf445" : "#fffdf4b0");
  shine.addColorStop(1, "#fffdf400");
  ctx.fillStyle = shine;
  ctx.fillRect(0, 0, 200, 160);
  if (texture) drawTexture(ctx, texture.id, edge);
  ctx.restore();

  ctx.lineJoin = "round";
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = edge;
  ctx.stroke(path);

  const accents = {
    dumpling: "M59 49Q64 65 58 73M84 42Q91 59 81 70M111 43Q117 59 110 68M139 53Q145 64 138 73",
    bao: "M90 28Q80 49 62 59M99 28Q101 47 91 58M109 30Q118 51 131 55",
    cube: "M43 32Q33 39 33 52V88",
    "cat-paw": "M31 74Q37 67 45 74M50 40Q59 32 65 43M80 23Q91 17 94 31M120 31Q128 25 133 39M150 57Q159 51 163 61",
    toast: "M47 61Q55 36 101 36Q146 35 156 61",
    bunny: "M53 23Q62 39 67 65M145 23Q138 39 133 65",
    "ice-cream": "M56 81Q63 87 76 82Q83 101 94 87Q105 78 113 87Q123 93 144 80M78 113L109 135M90 103L124 124",
    unicorn: "M104 27L122 34M96 36L125 43M34 64Q49 51 71 67",
    dino: "M145 58Q157 62 169 53M54 122Q64 117 67 108",
    octopus: "M29 120Q38 120 42 112M62 133Q67 131 72 123M139 129Q148 123 150 119M172 120Q164 117 161 110"
  };
  if (accents[shape.id]) {
    ctx.strokeStyle = edge;
    ctx.globalAlpha = .61;
    ctx.lineCap = "round";
    ctx.stroke(new Path2D(accents[shape.id]));
    ctx.globalAlpha = 1;
  }

  const faceY = { bunny: 103, "cat-paw": 104, "ice-cream": 48, dino: 44, frog: 93, bao: 96 }[shape.id] || 85;
  const center = shape.id === "dino" ? 138 : 100;
  for (const offset of [-21, 21]) {
    const x = center + offset;
    oval(ctx, x, faceY, 5, 7, "#402637");
    oval(ctx, x - 1, faceY - 3, 1.8, 2, "#fff");
    oval(ctx, center + offset * 1.48, faceY + 11, 9, 4.5, "#ed659a79");
  }
  ctx.beginPath();
  ctx.moveTo(center - 7, faceY + 7);
  ctx.quadraticCurveTo(center, faceY + 17, center + 7, faceY + 7);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#402637";
  ctx.lineCap = "round";
  ctx.stroke();
  if (charms.length) drawCharms(ctx, path, charms, center, faceY);
  ctx.restore();
}

function drawCharms(ctx, path, charms, faceX, faceY) {
  // Fit charms inside the outline and keep the eyes and mouth clear.
  let size = 28;
  let slots;
  ctx.save();
  ctx.resetTransform();
  for (; size >= 4; size -= 2) {
    slots = [];
    const padding = size / 2 + 1;
    const step = size + 3;
    for (let y = padding; y < 160 - padding; y += step) {
      for (let x = padding; x < 200 - padding; x += step) {
        if (Math.abs(x - faceX) < 41 + padding && y > faceY - 9 - padding && y < faceY + 17 + padding) continue;
        if (ctx.isPointInPath(path, x - padding, y - padding)
          && ctx.isPointInPath(path, x + padding, y - padding)
          && ctx.isPointInPath(path, x - padding, y + padding)
          && ctx.isPointInPath(path, x + padding, y + padding)) {
          slots.push({ x, y, distance: Math.hypot(x - 151, y - 52) });
        }
      }
    }
    if (slots.length >= charms.length || size === 4) break;
  }
  ctx.restore();
  slots.sort((first, second) => first.distance - second.distance);
  ctx.font = `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "#70315455";
  ctx.shadowOffsetY = 1;
  ctx.shadowBlur = 2;
  for (const [index, slot] of slots.slice(0, charms.length).entries()) {
    ctx.fillText(charms[index].icon, slot.x, slot.y);
  }
}

function oval(ctx, x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawTexture(ctx, id, edge) {
  if (id === "swirl") {
    for (let index = -160; index < 210; index += 24) {
      ctx.beginPath();
      ctx.moveTo(index, 160);
      ctx.bezierCurveTo(index + 55, 106, index + 128, 90, index + 125, 0);
      const bands = ["#fff4a68c", "#f9b8e68c", "#bfa5ff8c", "#a6f1ef8c"];
      ctx.strokeStyle = bands[((index + 160) / 24) % bands.length];
      ctx.lineWidth = 10;
      ctx.stroke();
    }
    return;
  }
  if (id === "smooth") return;
  const spacing = { clay: 9, foam: 7, sugar: 6, jelly: 22, beads: 14, glitter: 10, fuzzy: 6, bubble: 28 }[id];
  for (let row = 0; row * spacing < 160; row++) {
    for (let col = 0; col * spacing < 200; col++) {
      const x = col * spacing + (row * 13 + col * 3) % 7;
      const y = row * spacing + (col * 11 + row * 5) % 7;
      const speck = (row * 17 + col * 13) % 11;
      if (id === "glitter" && speck > 7) {
        ctx.fillStyle = speck === 8 ? "#fff2a9" : "#fff8fb";
        ctx.fillRect(x - 3, y - .7, 6, 1.4);
        ctx.fillRect(x - .7, y - 3, 1.4, 6);
      } else if (id === "beads" || id === "bubble" || id === "jelly") {
        const radius = id === "bubble" ? 7 : 2 + speck % 4;
        ctx.globalAlpha = id === "jelly" ? .2 : .35;
        oval(ctx, x, y, radius, radius, edge);
        ctx.globalAlpha = 1;
        oval(ctx, x - 1, y - 2, radius * .72, radius * .6, "#fffdf475");
      } else {
        const radius = id === "fuzzy" ? .65 : .45 + speck / 12;
        oval(ctx, x, y, radius, id === "fuzzy" ? 2.2 : radius, speck > 5 ? "#fffdf481" : "#59374927");
      }
    }
  }
}
