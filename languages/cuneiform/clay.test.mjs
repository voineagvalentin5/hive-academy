// node --test languages/cuneiform/clay.test.mjs
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createClay, DEPTH } from './clay.js';
import { FACE, SHAPES } from './engine.js';

const near = (a, b, e = 0.01) => assert.ok(Math.abs(a - b) <= e, `${a} is not within ${e} of ${b}`);
const lowest = (clay) => clay.heights.reduce((m, h) => Math.min(m, h), 0);
const highest = (clay) => clay.heights.reduce((m, h) => Math.max(m, h), 0);
const flatNormals = (clay) => { for (let i = 0; i < clay.normals.length; i += 4) if (clay.normals[i] !== 128 || clay.normals[i + 1] !== 128 || clay.normals[i + 2] !== 255 || clay.normals[i + 3] !== 255) return false; return true; };
const touched = (clay) => { let n = 0; for (const h of clay.heights) if (h !== 0) n++; return n; };

describe('smooth clay', () => {
  test('the face is the size of the tablet, and is flat with its normals straight up', () => {
    const c = createClay({ unit: 32 });
    assert.equal(c.cols, FACE.w * 32);
    assert.equal(c.rows, FACE.h * 32);
    assert.equal(c.heights.length, c.cols * c.rows);
    assert.equal(c.normals.length, c.cols * c.rows * 4);
    assert.equal(lowest(c), 0);
    assert.ok(flatNormals(c));
  });
});

describe('a vertical wedge', () => {
  const c = createClay({ unit: 64 });
  c.stamp({ kind: 'vertical', x: 5, y: 3 });
  test('is deepest at the head and about as deep as a stylus corner goes', () => {
    near(c.heightAt(5, 3.04), -DEPTH, 0.03);
    assert.ok(lowest(c) <= -DEPTH * 0.9 && lowest(c) >= -DEPTH * 1.02);
  });
  test('shallows along the tail to nothing at the tip', () => {
    const a = c.heightAt(5, 3.2);
    const b = c.heightAt(5, 3.6);
    const d = c.heightAt(5, 3.95);
    assert.ok(a < b && b < d && d > -0.05 && d < 0, `${a} ${b} ${d}`);
    assert.ok(Math.abs(c.heightAt(5, 4.1)) < 1e-6, 'past the tip it is smooth clay');
  });
  test('has two flat sides that meet in a crease down the middle', () => {
    const mid = c.heightAt(5, 3.3);
    const sideL = c.heightAt(5 - 0.09, 3.3);
    const sideR = c.heightAt(5 + 0.09, 3.3);
    assert.ok(mid < sideL && mid < sideR);
    near(sideL, sideR, 0.01); // the same on both sides
  });
  test('faces its two sides in opposite directions: that is what the light catches', () => {
    const left = c.normalAt(5 - 0.1, 3.3);
    const right = c.normalAt(5 + 0.1, 3.3);
    assert.ok(left.x > 0.3, `left side tilts toward the crease: ${left.x}`);
    assert.ok(right.x < -0.3, `right side tilts toward the crease: ${right.x}`);
    near(left.x, -right.x, 0.1);
    near(left.y, right.y, 0.05); // the floor of the trough rises toward the tail, the same on both sides
    assert.ok(Math.abs(left.y) < 0.25);
  });
  test('has smooth clay all around, with a low rim of pushed-up clay just outside', () => {
    assert.ok(Math.abs(c.heightAt(3, 3.3)) < 1e-6);
    assert.ok(Math.abs(c.heightAt(7, 6)) < 1e-6);
    assert.ok(highest(c) > 0 && highest(c) < DEPTH * 0.25, `rim ${highest(c)}`);
  });
  test('leaves the normals straight up everywhere it did not touch', () => {
    const far = c.normalAt(2, 7);
    near(far.x, 0, 0.01); near(far.y, 0, 0.01);
  });
});

describe('the other wedges point where they should', () => {
  test('the horizontal wedge runs right from its head, deep at the left', () => {
    const c = createClay({ unit: 64 });
    c.stamp({ kind: 'horizontal', x: 4, y: 3 });
    assert.ok(c.heightAt(4.05, 3) < c.heightAt(4.5, 3) && c.heightAt(4.5, 3) < c.heightAt(4.9, 3));
    assert.ok(Math.abs(c.heightAt(3.8, 3)) < 0.02, 'nothing to the left of the head but a rounded back');
    assert.ok(c.normalAt(4.5, 3 - 0.1).y < -0.3 && c.normalAt(4.5, 3 + 0.1).y > 0.3, 'its two sides are the top and the bottom of the trough');
  });
  test('the diagonal wedge runs from the top left to the lower right', () => {
    const c = createClay({ unit: 64 });
    c.stamp({ kind: 'diagonal', x: 4, y: 3 });
    const k = Math.SQRT1_2;
    assert.ok(c.heightAt(4 + 0.1 * k, 3 + 0.1 * k) < -0.1);
    assert.ok(c.heightAt(4 + 0.8 * k, 3 + 0.8 * k) < 0, 'still in the trough near the tip');
    assert.ok(Math.abs(c.heightAt(4 + 0.8 * k, 3 - 0.8 * k)) < 0.02, 'the other diagonal is smooth');
  });
  test('the corner wedge is short, tail-less, pointing left, and a little deeper', () => {
    const c = createClay({ unit: 64 });
    c.stamp({ kind: 'corner', x: 5, y: 3 });
    assert.ok(c.heightAt(4.8, 3) < -0.1, 'inside, left of its head');
    assert.ok(Math.abs(c.heightAt(4.3, 3)) < 0.02, 'it ends within half a unit');
    assert.ok(Math.abs(c.heightAt(5.4, 3)) < 0.02, 'and has nothing on the right of the head');
    assert.ok(lowest(c) <= -DEPTH * 1.05, 'pressed with the point');
    assert.ok(SHAPES.corner.len < SHAPES.vertical.len);
  });
});

describe('pressing more than once', () => {
  test('pressing the same wedge again changes nothing', () => {
    const a = createClay({ unit: 48 });
    a.stamp({ kind: 'vertical', x: 5, y: 3 });
    const before = Float32Array.from(a.heights);
    const n = Uint8Array.from(a.normals);
    a.stamp({ kind: 'vertical', x: 5, y: 3 });
    assert.deepEqual(a.heights, before);
    assert.deepEqual(a.normals, n);
  });
  test('a second wedge next to the first leaves the first’s trough as it was', () => {
    const c = createClay({ unit: 64 });
    c.stamp({ kind: 'vertical', x: 5, y: 3 });
    const h = c.heightAt(5, 3.3);
    c.stamp({ kind: 'vertical', x: 5.6, y: 3 });
    near(c.heightAt(5, 3.3), h, 1e-6);
    assert.ok(c.heightAt(5.6, 3.3) < -0.1);
  });
  test('rebuilding from a list gives exactly what pressing them in order gave', () => {
    const list = [{ kind: 'vertical', x: 3, y: 2 }, { kind: 'horizontal', x: 5, y: 4 }, { kind: 'diagonal', x: 7, y: 2 }, { kind: 'corner', x: 9, y: 5 }];
    const a = createClay({ unit: 48 });
    for (const w of list) a.stamp(w);
    const b = createClay({ unit: 48 });
    b.stamp({ kind: 'vertical', x: 1, y: 1 }); // something that has to go
    b.rebuild(list);
    assert.deepEqual(b.heights, a.heights);
    assert.deepEqual(b.normals, a.normals);
  });
  test('taking the last wedge away (rebuild without it) restores smooth clay there', () => {
    const list = [{ kind: 'vertical', x: 3, y: 2 }, { kind: 'vertical', x: 6, y: 2 }];
    const c = createClay({ unit: 48 });
    c.rebuild(list);
    assert.ok(c.heightAt(6, 2.3) < -0.1);
    c.rebuild(list.slice(0, 1));
    assert.ok(Math.abs(c.heightAt(6, 2.3)) < 1e-6);
    assert.ok(c.heightAt(3, 2.3) < -0.1);
  });
  test('clear smooths the clay and the normals', () => {
    const c = createClay({ unit: 48 });
    c.stamp({ kind: 'corner', x: 4, y: 4 });
    c.clear();
    assert.equal(lowest(c), 0);
    assert.equal(highest(c), 0);
    assert.ok(flatNormals(c));
  });
  test('it counts its changes, so a renderer knows when to upload', () => {
    const c = createClay({ unit: 32 });
    const v = c.version;
    c.stamp({ kind: 'vertical', x: 3, y: 3 });
    assert.ok(c.version > v);
    const w = c.version;
    c.clear();
    assert.ok(c.version > w);
  });
});

describe('depth and edges', () => {
  test('a shallow press (a hidden number) is as shallow as asked, with gentler sides', () => {
    const deep = createClay({ unit: 64 });
    const shallow = createClay({ unit: 64 });
    deep.stamp({ kind: 'vertical', x: 5, y: 3 }, 1);
    shallow.stamp({ kind: 'vertical', x: 5, y: 3 }, 0.2);
    near(lowest(shallow), lowest(deep) * 0.2, 0.01);
    assert.ok(Math.abs(shallow.normalAt(5 - 0.1, 3.3).x) < Math.abs(deep.normalAt(5 - 0.1, 3.3).x) * 0.35);
  });
  test('a wedge only changes the pixels in its bounds', () => {
    const c = createClay({ unit: 48 });
    const w = { kind: 'diagonal', x: 6, y: 4 };
    const b = c.bounds(w);
    c.stamp(w);
    for (let j = 0; j < c.rows; j++) for (let i = 0; i < c.cols; i++) if (c.heights[j * c.cols + i] !== 0) assert.ok(i >= b.i0 && i <= b.i1 && j >= b.j0 && j <= b.j1, `${i},${j}`);
    assert.ok(touched(c) > 100);
  });
  test('wedges at and past the edge of the face are cut off, not wrapped or thrown', () => {
    const c = createClay({ unit: 32 });
    for (const [x, y] of [[0, 0], [FACE.w, FACE.h], [-1, 4], [FACE.w + 2, 3], [5, FACE.h - 0.2]]) assert.doesNotThrow(() => c.stamp({ kind: 'horizontal', x, y }));
    assert.ok(c.heightAt(FACE.w - 0.05, FACE.h - 0.05) <= 0);
  });
});
