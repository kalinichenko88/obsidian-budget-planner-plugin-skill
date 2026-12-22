import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { readProperty } from '../skills/budget-planner/scripts/front-matter/read-property.ts';
import { setProperty } from '../skills/budget-planner/scripts/front-matter/set-property.ts';

describe('readProperty', () => {
  test('reads a value, with either line end', () => {
    assert.equal(readProperty('---\ntotal: 16\ntags: []\n---\n# x', 'total'), '16');
    assert.equal(readProperty('---\r\ntotal: 16\r\ntags: []\r\n---\r\n# x', 'total'), '16');
  });

  test('gives null for an empty value, no front matter, or a body line', () => {
    assert.equal(readProperty('---\ntotal:\n---\n', 'total'), null);
    assert.equal(readProperty('# x\ntotal: 16\n', 'total'), null);
    assert.equal(readProperty('---\ntags: []\n---\ntotal: 16\n', 'total'), null);
    assert.equal(readProperty('---\nsubtotal: 5\n---\n', 'total'), null);
  });
});

describe('setProperty', () => {
  test('replaces a line in place', () => {
    assert.equal(setProperty('---\ntotal: 1\ntags: []\n---\nbody', 'total', 2), '---\ntotal: 2\ntags: []\n---\nbody');
  });

  test('adds a line before the closing mark', () => {
    assert.equal(setProperty('---\ntags: []\n---\nbody', 'total', 2), '---\ntags: []\ntotal: 2\n---\nbody');
  });

  test('adds a front matter block to a note with none', () => {
    assert.equal(setProperty('body\n', 'total', 2), '---\ntotal: 2\n---\nbody\n');
  });

  test('keeps CRLF and changes no other byte', () => {
    assert.equal(setProperty('---\r\ntotal: 1\r\n---\r\nb\r\n', 'total', 2), '---\r\ntotal: 2\r\n---\r\nb\r\n');
    assert.equal(setProperty('---\r\ntags: []\r\n---\r\nb', 'total', 2), '---\r\ntags: []\r\ntotal: 2\r\n---\r\nb');
    assert.equal(setProperty('b\r\nc', 'total', 2), '---\r\ntotal: 2\r\n---\r\nb\r\nc');
  });
});
