import assert from 'node:assert/strict';
import test from 'node:test';
import { errandBook, requests } from '../valley-errands.js';

function setup(t) {
  const saved = new Map();
  let paid = 0;
  const g = {
    reward(value) {
      paid += value;
    },
    toast() {},
  };
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = { getItem: (key) => saved.get(key), setItem: (key, value) => saved.set(key, value) };
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return { load: () => errandBook(g), saved, total: () => paid, storage };
}

test('each delivery has one destination and pays at most once across reloads', (t) => {
  const { load, total } = setup(t);
  const book = load();
  assert.equal(book.accept('studio'), true);
  assert.equal(book.accept('club'), false);
  assert.equal(book.finish('bank'), false);
  const resumed = load();
  assert.equal(resumed.active, 'studio');
  assert.equal(resumed.finish('studio'), true);
  assert.equal(resumed.finish('studio'), false);
  assert.equal(load().result('studio'), 'paid');
  assert.equal(load().accept('studio'), false);
  assert.equal(total(), requests.studio.pay);
});

test('returning or donating a delivery never pays, and restarting clears only neighborhood data', (t) => {
  const { load, total, saved } = setup(t);
  saved.set('velvet-save', 'story');
  const book = load();
  book.accept('club');
  book.abandon();
  assert.equal(load().active, null);
  assert.equal(book.finish('club'), false);
  assert.equal(book.accept('club'), true);
  assert.equal(book.finish('club', true), true);
  assert.equal(load().result('club'), 'gift');
  book.toggle('motel');
  assert.equal(load().enabled('motel'), true);
  book.reset();
  assert.equal(load().enabled('motel'), false);
  assert.equal(load().result('club'), undefined);
  assert.equal(saved.get('velvet-save'), 'story');
  assert.equal(total(), 0);
});

test('bad or inaccessible storage still allows favors for this visit', (t) => {
  const { load, storage } = setup(t);
  storage.getItem = () => '{';
  storage.setItem = () => {
    throw new Error('unavailable');
  };
  const book = load();
  assert.equal(book.accept('toString'), false);
  assert.equal(book.accept('bank'), true);
  assert.equal(book.finish('bank'), true);
  assert.equal(book.result('bank'), 'paid');
});
