import test from 'node:test';
import assert from 'node:assert/strict';
import { SALES_V2_MAIN_STAGES, SALES_V2_SIDE_STAGES, SALES_V2_STAGES, salesV2StageLabel } from '../src/lib/salesV2.js';

test('Sales V2 pipeline is the locked clean-slate pipeline', () => {
  assert.deepEqual(SALES_V2_MAIN_STAGES, ['assigned','first_contact','discovery','demo','proposal','negotiation','won','lost']);
  assert.deepEqual(SALES_V2_SIDE_STAGES, ['nurture']);
  assert.equal(new Set(SALES_V2_STAGES).size, 9);
});

test('legacy pipeline values are not V2 stages', () => {
  for (const legacy of ['new_lead','qualified','ready_to_call','contacted','follow_up','research_needed','ready_to_contact','demo_scheduled','demo_completed']) {
    assert.equal(SALES_V2_STAGES.includes(legacy), false);
  }
});

test('every V2 stage has a display label', () => {
  for (const stage of SALES_V2_STAGES) assert.notEqual(salesV2StageLabel(stage), 'Needs Review');
});
