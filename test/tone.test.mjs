import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  name, inject, SECTION_NAME, SECTION_ORDER, DEFAULT_TONE,
  buildTonePrompt, resolveTone, apply,
} from '../index.js';

function fakeCtx() {
  const sections = [];
  const disposers = [];
  return {
    sections,
    disposers,
    systemPrompt: {
      section(def) {
        sections.push(def);
        const dispose = () => { def.disposed = true; };
        return dispose;
      },
    },
    effect(gen) {
      const it = gen();
      let r = it.next();
      while (!r.done) { disposers.push(r.value); r = it.next(); }
    },
    unload() { for (const d of disposers) if (typeof d === 'function') d(); },
  };
}

test('manifest basics', () => {
  assert.equal(name, 'tone-mode');
  assert.deepEqual(inject, ['systemPrompt']);
  assert.equal(SECTION_NAME, 'tone-mode:voice');
  assert.ok(SECTION_ORDER > 8000);
});

test('resolveTone: default, custom, whitespace, invalid', () => {
  assert.equal(resolveTone(undefined), DEFAULT_TONE);
  assert.equal(resolveTone({}), DEFAULT_TONE);
  assert.equal(resolveTone({ tone: '  ' }), DEFAULT_TONE);
  assert.equal(resolveTone({ tone: 42 }), DEFAULT_TONE);
  assert.equal(resolveTone({ tone: ' 吐槽 ' }), '吐槽');
});

test('buildTonePrompt embeds tone and baseline rules', () => {
  const p = buildTonePrompt('吐槽');
  assert.ok(p.includes('说话语气：吐槽'));
  assert.ok(p.includes('去 AI 味'));
  assert.ok(p.includes('忠实原意'));
  assert.ok(p.includes('长度克制'));
  assert.ok(p.includes('只给结果'));
  assert.ok(p.includes('不改变你的能力'));
});

test('apply registers one global section with configured tone', () => {
  const ctx = fakeCtx();
  apply(ctx, { tone: '温柔' });
  assert.equal(ctx.sections.length, 1);
  const s = ctx.sections[0];
  assert.equal(s.name, SECTION_NAME);
  assert.equal(s.order, SECTION_ORDER);
  assert.equal(s.interpolate, false);
  assert.ok(s.text.includes('说话语气：温柔'));
  assert.ok(typeof s.retirement === 'string' && s.retirement.length > 0);
});

test('apply without config uses default tone', () => {
  const ctx = fakeCtx();
  apply(ctx);
  assert.ok(ctx.sections[0].text.includes('说话语气：' + DEFAULT_TONE));
});

test('unload disposes the section', () => {
  const ctx = fakeCtx();
  apply(ctx, { tone: '精简' });
  ctx.unload();
  assert.equal(ctx.sections[0].disposed, true);
});

test('tone change re-apply replaces rules (new section, old disposed)', () => {
  const ctx = fakeCtx();
  apply(ctx, { tone: '温柔' });
  ctx.unload();
  apply(ctx, { tone: '吐槽' });
  assert.equal(ctx.sections.length, 2);
  assert.equal(ctx.sections[0].disposed, true);
  assert.ok(ctx.sections[1].text.includes('说话语气：吐槽'));
  assert.ok(!ctx.sections[1].text.includes('说话语气：温柔'));
});
