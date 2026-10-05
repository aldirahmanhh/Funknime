import assert from 'node:assert/strict';

const mem = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  },
};

const { getBookmarks, isBookmarked, toggleBookmark, removeBookmark } =
  await import('../src/utils/bookmarks.js');

assert.deepEqual(getBookmarks('anime'), []);
assert.equal(isBookmarked('anime', 'x'), false);
assert.deepEqual(getBookmarks('nope'), []);
assert.equal(toggleBookmark('anime', { id: 'otakudesu:naruto', title: 'Naruto', poster: 'p', url: '/anime/naruto' }), true);
assert.equal(isBookmarked('anime', 'otakudesu:naruto'), true);
assert.equal(getBookmarks('anime').length, 1);
assert.equal(getBookmarks('donghua').length, 0);
assert.equal(toggleBookmark('anime', { id: 'otakudesu:naruto' }), false);
assert.equal(isBookmarked('anime', 'otakudesu:naruto'), false);
toggleBookmark('komik', { id: 'one-piece', title: 'One Piece', url: '/komik/one-piece' });
removeBookmark('komik', 'one-piece');
assert.deepEqual(getBookmarks('komik'), []);
console.log('bookmarks selfcheck: ok');
