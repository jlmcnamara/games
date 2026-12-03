// Run: node --test tools/game-kit/target-run.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ArcadeTargetRun as kit } from './target-run.js';

test('each pass uses the same feeds and visits every target twice', () => {
  const targets = ['A','B','C','D'].map(id => ({ id, x: 1, z: -2, halfWidth: 1, halfDepth: 1 }));
  const course = kit.course('2026-12-02', targets, 2);
  assert.deepEqual(course, kit.course('2026-12-02', targets, 2));
  assert.notDeepEqual(course, kit.course('2026-12-03', targets, 2));
  assert.deepEqual(course.map(r => r.target.id).sort(), ['A','A','B','B','C','C','D','D']);
  const run = kit.start(course);
  assert.equal(kit.settle(run, 0, {x:1,z:-2}).points, 150);
  assert.equal(kit.settle(run, 0, {x:1,z:-2}), null);
  assert.equal(kit.settle(run, 3, null), null);
  assert.equal(kit.settle(run, 1, {x:2,z:-2}).points, 200);
  assert.equal(kit.settle(run, 2, {x:2.001,z:-2}).points, 0);
  assert.equal(kit.settle(run, 3, null).points, 0);
  assert.equal(kit.settle(run, 4, {x:1,z:-2}).points, 150);
  assert.equal(run.longest, 2);
  assert.equal(run.points, 500);
});

test('the playable standalone includes both published toolkit implementations', () => {
  const game = readFileSync(new URL('../../roof-club/index.html', import.meta.url), 'utf8');
  for (const file of ['target-run.js', 'flight-guide.js']) {
    const source = readFileSync(new URL(file, import.meta.url), 'utf8').split('\nexport {')[0];
    assert.ok(game.includes(source), file);
  }
});
