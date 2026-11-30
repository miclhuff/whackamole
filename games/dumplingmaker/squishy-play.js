"use strict";

function createSquishyPlay(stage, toy, source, surface, material, sound) {
  const art = source.parentElement;
  const context = surface.getContext("2d");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointers = new Map();
  const neutral = () => ({ x: 0, y: 0, angle: 0, stretch: 1, axis: 0 });
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  let pose = neutral();
  let target = neutral();
  let velocity = { x: 0, y: 0, angle: 0 };
  let dents = [];
  let enabled = false;
  let frame;
  let lastFrame;
  let lastMove;
  let tapTimer;
  let releasedAt;
  let rebound = 0;

  function bounds() {
    return {
      x: Math.max(0, (stage.clientWidth - art.offsetWidth * .82) / 2 - 10),
      y: Math.max(0, (stage.clientHeight - art.offsetHeight * .82) / 2 - 15)
    };
  }

  function position(x, y, box = bounds()) {
    target.x = clamp(x, -box.x, box.x);
    target.y = clamp(y, -box.y, box.y);
  }

  function localPoint(x, y) {
    const box = toy.getBoundingClientRect();
    const dx = x - box.left - box.width / 2 - pose.x;
    const dy = y - box.top - box.height / 2 - pose.y;
    const angle = pose.angle + pose.axis;
    const along = (dx * Math.cos(angle) + dy * Math.sin(angle)) / pose.stretch;
    const across = (-dx * Math.sin(angle) + dy * Math.cos(angle)) * Math.sqrt(pose.stretch);
    return {
      x: clamp(.5 + (along * Math.cos(pose.axis) - across * Math.sin(pose.axis)) / box.width, .04, .96),
      y: clamp(.5 + (along * Math.sin(pose.axis) + across * Math.cos(pose.axis)) / box.height, .04, .96)
    };
  }

  function dentAt(x, y, pressure) {
    const dent = { x, y, depth: .001, pressure, pullX: 0, pullY: 0, active: true };
    dents.push(dent);
    if (dents.length > 6) dents.shift();
    return dent;
  }

  function requestFrame() {
    if (!frame) {
      lastFrame = undefined;
      frame = window.requestAnimationFrame(update);
    }
  }

  function update(time) {
    const elapsed = Math.min(34, time - (lastFrame ?? time - 16));
    lastFrame = time;
    const texture = material();
    const recovery = reducedMotion.matches ? Math.min(180, texture.recovery) : texture.recovery;
    const following = 1 - Math.exp(-elapsed / 28);
    const relaxing = 1 - Math.exp(-elapsed / (recovery / 4));
    const held = pointers.size > 0;
    const moving = !held && Math.abs(velocity.x) + Math.abs(velocity.y) + Math.abs(velocity.angle * 50) > .001;
    if (moving) {
      const box = bounds();
      const nextX = target.x + velocity.x * elapsed;
      const nextY = target.y + velocity.y * elapsed;
      position(nextX, nextY, box);
      const bounce = texture.material === "jelly" ? -.62 : -.25;
      if (target.x !== nextX) velocity.x *= bounce;
      if (target.y !== nextY) velocity.y *= bounce;
      target.angle += velocity.angle * elapsed;
      const friction = Math.exp(-elapsed / (texture.material === "jelly" ? 190 : 115));
      velocity.x *= friction;
      velocity.y *= friction;
      velocity.angle *= friction;
    }
    if (!held) target.stretch = 1;
    for (const key of ["x", "y", "angle"]) pose[key] += (target[key] - pose[key]) * following;
    pose.axis = target.axis;
    pose.stretch += (target.stretch - pose.stretch) * (held ? following : relaxing);

    for (const dent of dents) {
      dent.depth += ((dent.active ? dent.pressure : 0) - dent.depth) * (dent.active ? following : relaxing);
      if (!dent.active) {
        dent.pullX *= 1 - relaxing;
        dent.pullY *= 1 - relaxing;
      }
    }
    dents = dents.filter(dent => dent.active || dent.depth > .007);
    const dentAnimating = dents.some(dent => !dent.active || Math.abs(dent.pressure - dent.depth) > .006);
    const pressDepth = dents.reduce((maximum, dent) => Math.max(maximum, dent.depth), 0);
    const sinceRelease = releasedAt === undefined ? Infinity : time - releasedAt;
    const jiggle = sinceRelease < 650 && !reducedMotion.matches
      ? rebound * Math.sin(sinceRelease / 29) * Math.exp(-sinceRelease / 145) : 0;
    const squash = pressDepth * .22 - jiggle;
    art.style.transform = `translate(${pose.x}px, ${pose.y}px) rotate(${pose.angle}rad)
      rotate(${pose.axis}rad) scale(${pose.stretch}, ${1 / Math.sqrt(pose.stretch)})
      rotate(${-pose.axis}rad) scale(${1 + squash * .48}, ${1 - squash})`;

    surface.hidden = !context || dents.length === 0;
    source.style.opacity = surface.hidden ? "" : "0";
    if (!surface.hidden) drawSquishyDents(context, source, dents);
    const settling = Math.abs(target.x - pose.x) + Math.abs(target.y - pose.y) > .2
      || Math.abs(target.angle - pose.angle) > .003 || Math.abs(target.stretch - pose.stretch) > .006;
    frame = moving || settling || dentAnimating || (!reducedMotion.matches && rebound && sinceRelease < 650)
      ? window.requestAnimationFrame(update) : undefined;
  }

  stage.addEventListener("pointerdown", event => {
    if (!enabled || event.button !== 0 || pointers.size >= 2 || (!pointers.size && !art.contains(event.target))) return;
    const { pointerId, clientX, clientY, pressure, timeStamp } = event;
    if (!pointers.size) {
      target.x = pose.x;
      target.y = pose.y;
      target.angle = pose.angle;
    }
    lastMove = timeStamp;
    velocity = { x: 0, y: 0, angle: 0 };
    rebound = 0;
    const local = localPoint(clientX, clientY);
    pointers.set(pointerId, { x: clientX, y: clientY,
      dent: dentAt(local.x, local.y, material().squeeze * (pressure > .5 ? 1.2 : 1)) });
    if (pointers.size === 2) {
      const [first, second] = pointers.values();
      target.axis = Math.atan2(second.y - first.y, second.x - first.x) - target.angle;
    }
    stage.setPointerCapture(pointerId);
    toy.dataset.pressed = "";
    sound(material().material);
    requestFrame();
  });

  stage.addEventListener("pointermove", event => {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    const previousX = point.x, previousY = point.y;
    point.x = event.clientX;
    point.y = event.clientY;
    const elapsed = Math.max(8, event.timeStamp - lastMove);
    const dx = point.x - previousX, dy = point.y - previousY;
    const paired = pointers.size === 2;
    const movement = paired ? .5 : .78;
    position(target.x + dx * movement, target.y + dy * movement);
    let turn = 0;
    if (paired) {
      const other = [...pointers.values()].find(entry => entry !== point);
      const before = Math.atan2(previousY - other.y, previousX - other.x);
      const after = Math.atan2(point.y - other.y, point.x - other.x);
      const beforeLength = Math.hypot(previousX - other.x, previousY - other.y);
      const afterLength = Math.hypot(point.x - other.x, point.y - other.y);
      if (beforeLength > 12 && afterLength > 12) {
        turn = Math.atan2(Math.sin(after - before), Math.cos(after - before));
        target.angle += turn;
        target.stretch = clamp(target.stretch * afterLength / beforeLength, .52, 1.8);
      }
    }
    lastMove = event.timeStamp;
    velocity.x = clamp(velocity.x * .45 + dx * movement / elapsed * .55, -2.4, 2.4);
    velocity.y = clamp(velocity.y * .45 + dy * movement / elapsed * .55, -2.4, 2.4);
    velocity.angle = clamp(velocity.angle * .45 + turn / elapsed * .55, -.018, .018);
    const local = localPoint(point.x, point.y);
    point.dent.pullX = clamp(local.x - point.dent.x, -.23, .23);
    point.dent.pullY = clamp(local.y - point.dent.y, -.23, .23);
    point.dent.pressure = clamp(material().squeeze * (.85 + Math.hypot(dx, dy) / 44), .15, .67);
    requestFrame();
  });

  function release(event) {
    const point = pointers.get(event.pointerId);
    if (!point) return;
    point.dent.active = false;
    if (event.type === "pointerup") {
      // A quick tap can end before the first animation frame.
      point.dent.depth = Math.max(point.dent.depth, point.dent.pressure * .55);
    }
    pointers.delete(event.pointerId);
    if (pointers.size) return;
    delete toy.dataset.pressed;
    if (event.type !== "pointerup" || event.timeStamp - lastMove > 95 || reducedMotion.matches) {
      velocity = { x: 0, y: 0, angle: 0 };
    }
    if (event.type === "pointerup") {
      const { material: name } = material();
      sound(name, true);
      rebound = name === "jelly" ? .17 : ["gel", "glitter", "swirl"].includes(name) ? .068 : 0;
      releasedAt = performance.now();
    }
    requestFrame();
  }

  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) stage.addEventListener(event, release);

  toy.addEventListener("click", event => {
    if (!enabled || event.detail !== 0 || pointers.size) return;
    window.clearTimeout(tapTimer);
    for (const dent of dents) dent.active = false;
    const texture = material();
    const dent = dentAt(.55, .43, texture.squeeze);
    sound(texture.material);
    requestFrame();
    tapTimer = window.setTimeout(() => {
      dent.active = false;
      sound(texture.material, true);
      requestFrame();
    }, 180);
  });

  toy.addEventListener("keydown", event => {
    const offset = { ArrowLeft: [-22, 0], ArrowRight: [22, 0], ArrowUp: [0, -22], ArrowDown: [0, 22] }[event.key];
    if (!enabled || !offset) return;
    event.preventDefault();
    position(target.x + offset[0], target.y + offset[1]);
    requestFrame();
  });

  function reset() {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(tapTimer);
    frame = undefined;
    for (const id of pointers.keys()) {
      pointers.delete(id);
      if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    }
    dents = [];
    pose = neutral();
    target = neutral();
    velocity = { x: 0, y: 0, angle: 0 };
    rebound = 0;
    delete toy.dataset.pressed;
    art.style.transform = "";
    source.style.opacity = "";
    surface.hidden = true;
  }
  return {
    reset,
    enable(value) {
      enabled = value;
      if (!enabled) reset();
    }
  };
}

function drawSquishyDents(context, source, dents) {
  const width = source.width, height = source.height;
  const columns = 10, rows = 8;
  const cellWidth = width / columns, cellHeight = height / rows;
  const vertices = [];

  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const x = column / columns, y = row / rows;
      let dx = 0, dy = 0, weight = 0;
      // The outer canvas stays put while nearby pixels follow the fingertip.
      const edge = Math.min(1, x * 8, (1 - x) * 8, y * 8, (1 - y) * 8);
      for (const dent of dents) {
        const offsetX = x - dent.x, offsetY = y - dent.y;
        const influence = Math.exp(-(offsetX ** 2 + offsetY ** 2) / .043) * edge;
        weight += influence;
        dx += (dent.pullX * .56 - offsetX * dent.depth * .47) * influence;
        dy += (dent.pullY * .56 + dent.depth * .19 - offsetY * dent.depth * .32) * influence;
      }
      const divisor = Math.max(1, weight);
      vertices.push([(x + dx / divisor) * width, (y + dy / divisor) * height]);
    }
  }

  context.clearRect(0, 0, width, height);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * (columns + 1) + column;
      const topLeft = vertices[index], topRight = vertices[index + 1];
      const bottomLeft = vertices[index + columns + 1], bottomRight = vertices[index + columns + 2];
      drawTriangle(topLeft, topRight, bottomLeft, column * cellWidth, row * cellHeight, 1);
      drawTriangle(bottomRight, bottomLeft, topRight, (column + 1) * cellWidth, (row + 1) * cellHeight, -1);
    }
  }

  context.save();
  context.globalCompositeOperation = "source-atop";
  for (const dent of dents) {
    const x = (dent.x + dent.pullX * .45) * width;
    const y = (dent.y + .06 * dent.depth + dent.pullY * .45) * height;
    const radius = width * (.08 + .09 * dent.depth);
    const shade = context.createRadialGradient(x, y, 0, x, y, radius);
    shade.addColorStop(0, `rgba(69, 31, 60, ${dent.depth * .47})`);
    shade.addColorStop(.62, "rgba(69, 31, 60, 0)");
    shade.addColorStop(.81, `rgba(255, 250, 242, ${dent.depth * .22})`);
    shade.addColorStop(1, "rgba(255, 250, 242, 0)");
    context.fillStyle = shade;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  context.restore();

  function drawTriangle(origin, across, down, sourceX, sourceY, direction) {
    const [x, y] = origin;
    const a = (across[0] - x) / (cellWidth * direction);
    const b = (across[1] - y) / (cellWidth * direction);
    const c = (down[0] - x) / (cellHeight * direction);
    const d = (down[1] - y) / (cellHeight * direction);
    const centerX = (x + across[0] + down[0]) / 3;
    const centerY = (y + across[1] + down[1]) / 3;
    context.save();
    context.beginPath();
    const points = [origin, across, down];
    for (let i = 0; i < points.length; i++) {
      const [px, py] = points[i];
      // A small overlap avoids hairline seams between antialiased triangles.
      const expandedX = centerX + (px - centerX) * 1.045;
      const expandedY = centerY + (py - centerY) * 1.045;
      if (i === 0) context.moveTo(expandedX, expandedY);
      else context.lineTo(expandedX, expandedY);
    }
    context.closePath();
    context.clip();
    context.transform(a, b, c, d, x - a * sourceX - c * sourceY, y - b * sourceX - d * sourceY);
    context.drawImage(source, 0, 0);
    context.restore();
  }
}
