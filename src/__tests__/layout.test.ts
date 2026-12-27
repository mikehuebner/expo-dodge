import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Regions } from '../ExpoDodge.types.ts';
import { emptyRegions, foldIn } from '../regions.ts';
import { sideClearance } from '../sideClearance.ts';
import { topClearance } from '../topClearance.ts';

const none = { top: 0, left: 0, bottom: 0, right: 0 };

/** An upright iPhone, 393 points wide, with its island in the middle. */
const upright: Regions = {
  ...emptyRegions,
  occlusions: [{ frame: { x: 133.5, y: 14, width: 126, height: 37 }, margins: none }],
  safeArea: { ...none, top: 59, bottom: 34 },
};

/** A closed iPhone Duo, 466 points wide, as the simulator reports it: camera and status column. */
const duo: Regions = {
  ...emptyRegions,
  occlusions: [
    { frame: { x: 399.7, y: 29.3, width: 37, height: 37 }, margins: none },
    { frame: { x: 382, y: 0, width: 84, height: 174 }, margins: none },
  ],
  verticalBar: 'right',
  safeArea: { ...none, right: 84, bottom: 34 },
};

test('a band beside the status column keeps clear of it, one below keeps the full width', () => {
  assert.deepEqual(sideClearance(duo, 100, 50, 466), { left: 0, right: 84 });
  assert.deepEqual(sideClearance(duo, 174, 50, 466), { left: 0, right: 0 });
});

test('a band steps aside gradually within the lead', () => {
  assert.deepEqual(sideClearance(duo, 174 + 16, 50, 466, 32), { left: 0, right: 42 });
  assert.deepEqual(sideClearance(duo, 174 + 32, 50, 466, 32), { left: 0, right: 0 });
});

test('with a tab bar in the status column a band keeps clear of it at every height', () => {
  // The tab bar's pill spans 442 to 654 here.
  assert.deepEqual(sideClearance(duo, 500, 50, 466, 32), { left: 0, right: 0 });
  assert.deepEqual(sideClearance(duo, 500, 50, 466, 32, true), { left: 0, right: 84 });
  const onLeft: Regions = {
    ...emptyRegions,
    verticalBar: 'left',
    safeArea: { ...none, left: 84, bottom: 34 },
  };
  assert.deepEqual(sideClearance(onLeft, 500, 50, 466, 32, true), { left: 84, right: 0 });
});

test('without a status column a tab bar needs no room at the sides', () => {
  const sideways: Regions = { ...emptyRegions, safeArea: { ...none, left: 59, right: 59 } };
  assert.deepEqual(sideClearance(sideways, 300, 50, 852, 32, true), { left: 0, right: 0 });
});

test('an island in the middle pushes a band down, not sideways', () => {
  assert.deepEqual(sideClearance(upright, 0, 60, 393), { left: 0, right: 0 });
  assert.equal(topClearance(upright, 393), 51);
});

test('occlusions to one side need no room at the top', () => {
  assert.equal(topClearance(duo, 466), 0);
});

test('a camera at the bottom of an upside-down phone needs no room at the top', () => {
  const upsideDown: Regions = {
    ...emptyRegions,
    occlusions: [{ frame: { x: 180, y: 800, width: 40, height: 52 }, margins: none }],
    safeArea: { ...none, top: 24, bottom: 52 },
  };
  assert.equal(topClearance(upsideDown, 400), 0);
});

test('margins are already part of the frame', () => {
  const frame = { x: 382, y: 0, width: 84, height: 174 };
  const margins = { top: 20, left: 20, bottom: 20, right: 20 };
  const regions = { ...duo, occlusions: [{ frame, margins }] };
  assert.deepEqual(sideClearance(regions, 30, 20, 466), { left: 0, right: 84 });
});

test('the fold gives the panes on each side of it', () => {
  const margins = { ...none, left: 20, right: 20 };
  const across = { frame: { x: 455.5, y: 0, width: 40, height: 669 }, margins };
  assert.deepEqual(foldIn({ ...emptyRegions, divisions: [across] }, 951, 669), {
    direction: 'row',
    gap: 40,
    first: 455.5,
    second: 455.5,
  });
  const down = { frame: { x: 0, y: 455.5, width: 669, height: 0 }, margins: none };
  assert.deepEqual(foldIn({ ...emptyRegions, divisions: [down] }, 669, 951), {
    direction: 'column',
    gap: 0,
    first: 455.5,
    second: 495.5,
  });
  assert.equal(foldIn(emptyRegions, 669, 951), null);
});
