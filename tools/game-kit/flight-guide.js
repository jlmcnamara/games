// Game Studio Toolkit, flight guide v1. The caller owns prediction and the simulation clock.
// Points must be time-ordered world positions {x,y,z,t}. One reusable line draw, no extra loop.
function createFlightGuide({ BufferGeometry, Float32BufferAttribute, LineSegments, LineBasicMaterial }, scene) {
  const capacity = 24;
  const geometry = new BufferGeometry();
  const vertices = new Float32BufferAttribute(new Float32Array(capacity * 6), 3);
  geometry.setAttribute("position", vertices);
  const material = new LineBasicMaterial({ transparent: true, opacity: 0.68, depthWrite: false, toneMapped: false });
  const mesh = new LineSegments(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  const ends = new Float64Array(capacity);
  let previous = null, count = 0;

  function update(points, endTime, now, color) {
    if (points !== previous) {
      previous = points;
      count = 0;
      let last = 0;
      while (last + 1 < points.length && points[last+1].t <= endTime) last++;
      const stride = Math.max(2, Math.ceil(last / capacity));
      for (let i = 0; i < last && count < capacity; i += stride) {
        const a = points[i], b = points[Math.min(last, i + Math.max(1, Math.floor(stride * 0.55)))];
        vertices.setXYZ(count*2, a.x, a.y, a.z);
        vertices.setXYZ(count*2+1, b.x, b.y, b.z);
        ends[count++] = b.t;
      }
      vertices.needsUpdate = true;
    }
    let first = 0;
    while (first < count && ends[first] < now) first++;
    material.color.setHex(color);
    geometry.setDrawRange(first*2, (count-first)*2);
    mesh.visible = first < count;
  }

  return { update, hide() { mesh.visible = false; }, dispose() {
    scene.remove(mesh); geometry.dispose(); material.dispose();
  }};
}

export { createFlightGuide };
