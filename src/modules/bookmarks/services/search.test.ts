import { describe, expect, it } from 'vitest';
import { createDefaultBookmarksData } from '../defaults';
import { createBookmarkSearch, normalizeSearchText } from './search.service';

describe('bookmark search', () => {
  it('ranks an exact shortcut above partial matches across workspaces', () => {
    const data = createDefaultBookmarksData();
    const [first, second] = data.workspaces;
    const partial = first!.groups[0]!.items[0]!;
    partial.shortcut = 'ghe';
    const exact = second!.groups[0]!.items[0]!;
    exact.shortcut = 'GH';
    const search = createBookmarkSearch(data.workspaces);

    expect(
      search(normalizeSearchText(' GH '))
        .slice(0, 2)
        .map(({ item }) => item.id)
    ).toEqual([exact.id, partial.id]);
  });

  it('normalizes Arabic letters and Persian half spaces in search fields', () => {
    const data = createDefaultBookmarksData();
    const item = data.workspaces[0]!.groups[0]!.items[0]!;
    item.tags = ['يك‌تست'];
    const search = createBookmarkSearch(data.workspaces);

    expect(search(normalizeSearchText('یک تست'))[0]?.item.id).toBe(item.id);
    expect(search(normalizeSearchText('   '))).toEqual([]);
  });

  it('finds words across the workspace, group, title and tag in any order', () => {
    const data = createDefaultBookmarksData();
    const search = createBookmarkSearch(data.workspaces);
    expect(search(normalizeSearchText('توسعه   repo کدنویسی GitHub'))[0]?.item.id).toBe(
      'site-github'
    );
    expect(search('github ناموجود')).toEqual([]);
  });
});
