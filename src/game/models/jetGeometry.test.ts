import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAirfoilWing,
  createLoftedFuselage,
  createVerticalTailAirfoil,
} from './jetGeometry';

test('createLoftedFuselage produces valid geometry with outward-facing unit normals and [0,1] UVs', () => {
  const geo = createLoftedFuselage(
    [
      { z: -5, rx: 0.1, ryTop: 0.1, ryBot: 0.1, profile: 'round' },
      { z: 0, rx: 1.5, ryTop: 0.9, ryBot: 0.6, profile: 'chine' },
      { z: 5, rx: 1.2, ryTop: 0.7, ryBot: 0.5, profile: 'twin_tunnel', tunnelDepth: 0.4 },
    ],
    20
  );

  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  assert.ok(pos && pos.count > 0);
  assert.ok(norm && norm.count === pos.count);
  assert.ok(uv && uv.count === pos.count);
  assert.ok(geo.index && geo.index.count > 0);

  // Check finiteness & outward-pointing radial normal dot product on middle ring
  for (let i = 0; i < pos.count; i++) {
    const nx = norm.getX(i);
    const ny = norm.getY(i);
    const nz = norm.getZ(i);
    assert.ok(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz));
    const u = uv.getX(i);
    const v = uv.getY(i);
    assert.ok(u >= -0.001 && u <= 1.001 && v >= -0.001 && v <= 1.001, `UV out of range: ${u}, ${v}`);
  }

  // Verify middle ring vertices have normals pointing radially outward (dot(posXY, normXY) > 0)
  const cols = 21;
  let outwardCount = 0;
  for (let c = 0; c < cols; c++) {
    const idx = cols + c;
    const dot = pos.getX(idx) * norm.getX(idx) + pos.getY(idx) * norm.getY(idx);
    if (dot > 0) outwardCount++;
  }
  assert.equal(outwardCount, cols, 'Every middle-ring vertex normal must point radially outward');
});

test('createAirfoilWing produces outward-facing upper/lower normals for both starboard and mirrored port wings', () => {
  const sections = [
    { span: 1.0, leadZ: -2.0, trailZ: 3.0, thickness: 0.3 },
    { span: 6.0, leadZ: 1.0, trailZ: 2.8, thickness: 0.1 },
  ];
  for (const mirrorX of [false, true]) {
    const geo = createAirfoilWing(sections, { mirrorX, chordSegs: 8 });
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    assert.ok(pos && norm && geo.index && geo.index.count > 0);

    // Mid-chord upper surface vertex should have positive +Y normal; lower surface should have negative -Y normal
    const upperIdx = 4; // mid-chord upper at root
    const lowerIdx = 12; // mid-chord lower at root
    assert.ok(norm.getY(upperIdx) > 0.5, `Upper wing normal must point +Y (mirrorX=${mirrorX}), got ${norm.getY(upperIdx)}`);
    assert.ok(norm.getY(lowerIdx) < -0.5, `Lower wing normal must point -Y (mirrorX=${mirrorX}), got ${norm.getY(lowerIdx)}`);
  }
});

test('createVerticalTailAirfoil produces clean upright aerodynamic fin geometry', () => {
  const geo = createVerticalTailAirfoil(
    [
      { span: 0.0, leadZ: 0.0, trailZ: 3.0, thickness: 0.16 },
      { span: 3.0, leadZ: 2.0, trailZ: 3.2, thickness: 0.07 },
    ],
    6
  );
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  assert.ok(bb.max.y > 2.9 && bb.min.y < 0.1, 'Vertical tail should span along +Y');
  assert.ok(bb.max.z > 3.1 && bb.min.z < 0.1, 'Vertical tail should sweep along +Z');
});
