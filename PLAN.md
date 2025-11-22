# Plan: Rewrite README Generation from Nushell to JSX/TypeScript

## Overview

This plan outlines the rewrite of the current Nushell-based README generation system into a JSX/TypeScript program using Bun. The new system will leverage JSX as a templating language to generate Markdown, using the same approach demonstrated in the reference project `.my/repos/react-playground/static-markdown-gen`.

## Current System Analysis

### Nushell Implementation (`do.nu`)

The current system has three main formatting functions:

1. **`format_html_repo_listing_table`**: Generates an HTML table with repos in 5-column rows
   - Filters: excludes archived and forked repos
   - Sorting: alphabetically by name
   - Transformation: removes '-playground' suffix from display names
   - Output: HTML `<tr>` and `<td>` tags

2. **`format_md_repo_listing_list`**: Generates a Markdown bulleted list of repos
   - Filters: excludes archived and forked repos
   - Sorting: alphabetically by name
   - Format: `* [repo-name](url)\n  * > description`

3. **`format_md_gist_listing`**: Generates a Markdown list of gists
   - Format: `* [\`filename\`](url)`
   - Uses first file in each gist

### Template System

The system uses `README.template.md` with three placeholders:
- `%REPOS_TABLE%` - HTML table of repos
- `%REPOS_LIST%` - Markdown list of repos with descriptions
- `%GISTS%` - Markdown list of gists

### Data Sources

- `repos.json`: Array of GitHub repository objects with fields: `name`, `html_url`, `description`, `archived`, `fork`
- `gists.json`: Array of GitHub gist objects with fields: `html_url`, `files` (object where keys are filenames)

## Reference Implementation Analysis

The reference project (`.my/repos/react-playground/static-markdown-gen`) demonstrates:

### Core Architecture

1. **`jsx-to-markdown.tsx`**: Custom JSX factory and renderer
   - `md()` function: JSX factory that creates mdast AST nodes
   - `Fragment` symbol: Allows grouping without wrapper
   - `renderToMarkdown()`: Serializes mdast to Markdown string
   - Supported elements: `document`, `h1-h6`, `p`, `ul`, `ol`, `li`, `strong`, `hr`

2. **`main.tsx`**: Application entry point
   - Uses `/** @jsx md */` pragma
   - Defines components that return JSX
   - Reads JSON data, renders component, writes output

3. **`tsconfig.json`**: TypeScript configuration
   - `jsx: "react"` - Use classic createElement pattern
   - `jsxFactory: "md"` - Custom factory function
   - `jsxFragmentFactory: "Fragment"` - Custom fragment handler
   - `module: "ESNext"` - Modern ES modules
   - `moduleResolution: "bundler"` - Bundler-style resolution

4. **`package.json`**: Dependencies
   - `mdast-util-to-markdown` - Markdown serializer
   - `@types/mdast` - TypeScript types for mdast
   - `type: "module"` - Use ES modules

## New Implementation Plan

### 1. Project Setup

Create a Bun-based TypeScript project with the following structure:
```
/
├── src/
│   ├── jsx-to-markdown.tsx    (copied from reference)
│   ├── generate-readme.tsx    (new main file)
│   ├── components.tsx          (new React-style components)
│   └── types.ts               (TypeScript types for GitHub data)
├── package.json
├── tsconfig.json
├── README.template.md         (keep existing)
├── repos.json                 (keep existing)
├── gists.json                 (keep existing)
└── do.nu                      (update to call new script)
```

### 2. Extend JSX-to-Markdown Support

The reference implementation needs extensions to support:

**Additional Elements Needed:**
- `<a href="...">text</a>` - Links (maps to mdast `link` node)
- `<code>text</code>` - Inline code (maps to mdast `inlineCode` node)
- `<blockquote>` - Blockquotes (maps to mdast `blockquote` node)
- `<table>`, `<tr>`, `<td>` - HTML tables (special case: pass through as raw HTML)

**HTML-in-Markdown Strategy:**

For the HTML table, we have two options:
1. **Raw HTML nodes**: Use mdast `html` node type to embed raw HTML strings
2. **Table extension**: Use mdast-util-gfm-table for proper table support

**Recommendation**: Use raw HTML nodes (option 1) because:
- The current template already uses HTML tables
- Simpler implementation
- No additional dependencies needed

### 3. Component Design

**`ReposTable` Component:**
```tsx
function ReposTable({ repos }: { repos: Repo[] }) {
  const filteredRepos = repos
    .filter(r => !r.archived && !r.fork)
    .sort((a, b) => a.name.localeCompare(b.name));

  const rows = chunk(filteredRepos, 5);

  return (
    <html-table>
      {rows.map(row => (
        <html-tr>
          {row.map(repo => (
            <html-td>
              <a href={repo.html_url}>
                {repo.name.replace(/-playground$/, '')}
              </a>
            </html-td>
          ))}
        </html-tr>
      ))}
    </html-table>
  );
}
```

**`ReposList` Component:**
```tsx
function ReposList({ repos }: { repos: Repo[] }) {
  const filteredRepos = repos
    .filter(r => !r.archived && !r.fork)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <ul>
      {filteredRepos.map(repo => (
        <li>
          <a href={repo.html_url}>{repo.name}</a>
          <ul>
            <li>
              <blockquote>{repo.description}</blockquote>
            </li>
          </ul>
        </li>
      ))}
    </ul>
  );
}
```

**`GistsList` Component:**
```tsx
function GistsList({ gists }: { gists: Gist[] }) {
  return (
    <ul>
      {gists.map(gist => {
        const firstFilename = Object.keys(gist.files)[0];
        const file = gist.files[firstFilename];
        return (
          <li>
            <a href={gist.html_url}>
              <code>{file.filename}</code>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
```

### 4. Main Generation Script

**`src/generate-readme.tsx`:**
```tsx
/** @jsx md */
import { readFileSync, writeFileSync } from 'fs';
import { md, renderToMarkdown } from './jsx-to-markdown';
import { ReposTable, ReposList, GistsList } from './components';
import type { Repo, Gist } from './types';

const repos: Repo[] = JSON.parse(readFileSync('./repos.json', 'utf-8'));
const gists: Gist[] = JSON.parse(readFileSync('./gists.json', 'utf-8'));
const template = readFileSync('./README.template.md', 'utf-8');

const reposTable = renderToMarkdown(<ReposTable repos={repos} />);
const reposList = renderToMarkdown(<ReposList repos={repos} />);
const gistsList = renderToMarkdown(<GistsList gists={gists} />);

const output = template
  .replace('%REPOS_TABLE%', reposTable)
  .replace('%REPOS_LIST%', reposList)
  .replace('%GISTS%', gistsList);

writeFileSync('./README.md', output);

console.log('README.md was generated.');
```

### 5. Type Definitions

**`src/types.ts`:**
```typescript
export interface Repo {
  name: string;
  html_url: string;
  description: string;
  archived: boolean;
  fork: boolean;
}

export interface GistFile {
  filename: string;
  type: string;
  language: string;
  raw_url: string;
  size: number;
}

export interface Gist {
  html_url: string;
  files: Record<string, GistFile>;
  description: string;
}
```

### 6. JSX-to-Markdown Extensions

Extend the `md()` function in `jsx-to-markdown.tsx`:

```typescript
// Add to the md() function:
if (type === 'a') return { type: 'link', url: props?.href || '', children: kids };
if (type === 'code') return { type: 'inlineCode', value: kids.map(k => k.value || '').join('') };
if (type === 'blockquote') return { type: 'blockquote', children: kids };

// For HTML passthrough (tables):
if (type === 'html-table') {
  // Construct raw HTML string from children
  const tableContent = kids.map(renderHtmlNode).join('\n');
  return { type: 'html', value: `<table>\n${tableContent}\n</table>` };
}
if (type === 'html-tr') {
  return { tag: 'tr', children: kids }; // marker for table row
}
if (type === 'html-td') {
  return { tag: 'td', children: kids }; // marker for table cell
}
```

Add helper function:
```typescript
function renderHtmlNode(node: any): string {
  if (node.tag === 'tr') {
    const cells = node.children.map(renderHtmlNode).join('\n');
    return `<tr>\n${cells}</tr>`;
  }
  if (node.tag === 'td') {
    // Extract text and links from children
    const content = extractTextContent(node.children);
    return `<td>${content}</td>`;
  }
  return '';
}

function extractTextContent(nodes: any[]): string {
  return nodes.map(n => {
    if (n.type === 'text') return n.value;
    if (n.type === 'link') return `<a href='${n.url}'>${extractTextContent(n.children)}</a>`;
    return '';
  }).join('');
}
```

### 7. Package Configuration

**`package.json`:**
```json
{
  "name": "dgroomes-readme-gen",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "generate": "bun run src/generate-readme.tsx"
  },
  "dependencies": {
    "mdast-util-to-markdown": "2.1.2"
  },
  "devDependencies": {
    "@types/mdast": "4.0.4",
    "@types/node": "24.10.1",
    "bun-types": "^1.0.0"
  }
}
```

**`tsconfig.json`:**
Copy from reference project with same settings.

### 8. Update `do.nu`

Update the `generate-readme` function:
```nushell
export def generate-readme [] {
    cd $DIR
    bun run src/generate-readme.tsx
}
```

Keep existing functions for `setup`, `refresh-repos`, `refresh-gists` unchanged.

### 9. Utility Functions

**Chunk function** (in `components.tsx`):
```typescript
export function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}
```

## Implementation Challenges

### Challenge 1: HTML Tables in Markdown

The current implementation uses HTML `<table>` syntax directly in the Markdown output. This is a special case because:
- Markdown doesn't have native table syntax (except GFM)
- The template expects raw HTML table elements
- We need to construct HTML strings from JSX

**Solution**: Create special `html-*` pseudo-elements that render to raw HTML strings in the mdast tree.

### Challenge 2: Nested Lists with Blockquotes

The current format is:
```markdown
* [repo-name](url)
  * > description
```

This is a list item containing another list with a blockquote. Need to ensure proper mdast structure.

**Solution**: Use nested JSX structure:
```tsx
<li>
  <a href={url}>{name}</a>
  <ul>
    <li>
      <blockquote>{description}</blockquote>
    </li>
  </ul>
</li>
```

### Challenge 3: Inline Code in Links

For gists, the format is: `` [`filename`](url) ``

This is a link containing inline code.

**Solution**: Support `<code>` as a child of `<a>`:
```tsx
<a href={gist.html_url}>
  <code>{file.filename}</code>
</a>
```

## Implementation Steps

1. **Setup project structure** (create directories, copy reference files)
2. **Install dependencies** (`bun install`)
3. **Create type definitions** (`types.ts`)
4. **Extend JSX-to-Markdown** (add support for links, code, blockquotes, HTML tables)
5. **Implement utility functions** (chunk)
6. **Create components** (`ReposTable`, `ReposList`, `GistsList`)
7. **Create main script** (`generate-readme.tsx`)
8. **Test with existing data** (run and compare output with current README.md)
9. **Update `do.nu`** (modify generate-readme function)
10. **Clean up** (remove old Nushell formatting functions if desired)

## Success Criteria

- Running `bun run src/generate-readme.tsx` generates identical README.md to current Nushell script
- All repos are properly filtered (no archived, no forked)
- All repos are sorted alphabetically
- Table has 5 columns per row
- Repo descriptions appear in nested blockquotes
- Gist filenames appear in inline code backticks
- TypeScript compiles without errors
- Can maintain and extend the code more easily than string manipulation in Nushell

## Migration Notes

**Keep:**
- `README.template.md` - No changes needed
- `repos.json` and `gists.json` - Data format stays the same
- `refresh-github-data.py` - Python script unchanged
- `do.nu` setup, refresh-repos, refresh-gists functions

**Replace:**
- Nushell formatting functions → JSX components
- String manipulation → JSX templating
- Manual escaping → Automatic via mdast

**New:**
- TypeScript type safety
- Component-based architecture
- Reusable utilities
- Better maintainability

## Future Enhancements

Once the basic rewrite is complete, consider:
1. Add tests for components
2. Split template into JSX (eliminate string replacement)
3. Add date/timestamp to generated README
4. Add statistics (total repos, total gists, etc.)
5. Support filtering repos by topic/language
6. Generate table of contents
7. Add GitHub Actions workflow status badges (was in wish list previously)
