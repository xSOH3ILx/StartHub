import type { Workspace } from '../schema';

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\s\u200c]+/g, ' ')
    .trim();
}

function indexWorkspaces(workspaces: Workspace[]) {
  return workspaces.flatMap((workspace) =>
    workspace.groups.flatMap((group) => {
      const workspaceKey = normalizeSearchText(workspace.name);
      const groupKey = normalizeSearchText(group.title);
      return group.items.map((item) => ({
        item,
        group: groupKey,
        workspace: workspaceKey,
        groupTitle: group.title,
        workspaceName: workspace.name,
        title: normalizeSearchText(item.title),
        shortcut: normalizeSearchText(item.shortcut ?? ''),
        description: normalizeSearchText(item.description ?? ''),
        tags: item.tags.map(normalizeSearchText),
        url: normalizeSearchText(item.url),
      }));
    })
  );
}

export function createBookmarkSearch(workspaces: Workspace[]) {
  // Build once on first use and reuse normalized fields while the data stays the same.
  let index: ReturnType<typeof indexWorkspaces> | undefined;

  return (query: string) => {
    if (!query) return [];
    index ??= indexWorkspaces(workspaces);
    // Keep exact phrases and shortcuts first. Otherwise allow words across fields.
    const words = query.split(' ');
    const matches = [];
    for (const entry of index) {
      let score = 0;
      if (entry.shortcut === query) score += 1000;
      else if (entry.shortcut.startsWith(query)) score += 120;

      if (entry.title.startsWith(query)) score += 50;
      else if (entry.title.includes(query)) score += 30;

      if (entry.tags.some((tag) => tag.includes(query))) score += 25;
      if (entry.url.includes(query)) score += 15;
      if (entry.description.includes(query)) score += 10;
      if (
        score === 0 &&
        words.every(
          (word) =>
            entry.title.includes(word) ||
            entry.url.includes(word) ||
            entry.shortcut.includes(word) ||
            entry.description.includes(word) ||
            entry.tags.some((tag) => tag.includes(word)) ||
            entry.group.includes(word) ||
            entry.workspace.includes(word)
        )
      )
        score = 1;
      if (score > 0) matches.push({ entry, score });
    }
    return matches.sort((a, b) => b.score - a.score).map(({ entry }) => entry);
  };
}
