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
│   ├── jsx-to-markdown.tsx    (extended from reference)
│   ├── generate-readme.tsx    (new main file)
│   ├── components.tsx          (new React-style components)
│   └── types.ts               (TypeScript types for GitHub data)
├── package.json
├── tsconfig.json
├── repos.json                 (keep existing)
├── gists.json                 (keep existing)
└── do.nu                      (update to call new script)
```

**Note:** We'll generate the full README.md directly from JSX, not use README.template.md anymore.

### 2. Extend JSX-to-Markdown Support

The reference implementation needs extensions to support:

**Additional Elements Needed:**
- `<a href="...">text</a>` - Links (maps to mdast `link` node)
- `<code>text</code>` - Inline code (maps to mdast `inlineCode` node)
- `<blockquote>` - Blockquotes (maps to mdast `blockquote` node)
- `<table>` - Markdown tables using mdast-util-gfm-table

**Pure Markdown Strategy:**

Since we're dropping HTML tables, we'll use GitHub Flavored Markdown (GFM) tables:
- Add `mdast-util-gfm-table` as a dependency
- Create a proper table component that generates mdast table nodes
- This gives us proper escaping and formatting automatically

### 3. Component Design

**Note:** All components are in a single file with the JSX pragma:
```tsx
/** @jsx md */
import { md, Fragment } from './jsx-to-markdown';
import type { Repo, Gist } from './types';
```

**`ReposTable` Component:**
```tsx
function ReposTable({ repos }: { repos: Repo[] }) {
  const filteredRepos = repos
    .filter(r => !r.archived && !r.fork)
    .sort((a, b) => a.name.localeCompare(b.name));

  const rows = chunk(filteredRepos, 5);

  return (
    <table>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i}>
            {row.map(repo => (
              <td key={repo.name}>
                <a href={repo.html_url}>
                  {repo.name.replace(/-playground$/, '')}
                </a>
              </td>
            ))}
            {/* Fill empty cells if row is incomplete */}
            {Array(5 - row.length).fill(null).map((_, j) => (
              <td key={`empty-${j}`}></td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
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
import { md, Fragment, renderToMarkdown } from './jsx-to-markdown';
import { ReposTable, ReposList, GistsList } from './components';
import type { Repo, Gist } from './types';

function README() {
  const repos: Repo[] = JSON.parse(readFileSync('./repos.json', 'utf-8'));
  const gists: Gist[] = JSON.parse(readFileSync('./gists.json', 'utf-8'));

  return (
    <document>
      <h1>Hello! 👋</h1>

      <p>
        This is my <a href="https://docs.github.com/en/free-pro-team@latest/github/setting-up-and-managing-your-github-profile/managing-your-profile-readme">
          GitHub "profile README"
        </a>.
        It is generated from TypeScript and JSX. For details, see the{' '}
        <a href="https://github.com/dgroomes/dgroomes/blob/main/README-2.md">project notes</a>.
      </p>

      <h2>My Repositories</h2>

      <p>
        Below is my personal fleet of <a href="https://github.com/dgroomes?tab=repositories">repositories</a>.
        It excludes <em>archived</em> repos.
      </p>

      <ReposTable repos={repos} />

      <ReposList repos={repos} />

      <h2>My Gists</h2>

      <p>
        Below is a list of <a href="https://gist.github.com/dgroomes">my gists</a>.
      </p>

      <GistsList gists={gists} />
    </document>
  );
}

const markdown = renderToMarkdown(README());
writeFileSync('./README.md', markdown);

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
import type { Root, Content, PhrasingContent, Table, TableRow, TableCell } from 'mdast';
import { toMarkdown } from 'mdast-util-to-markdown';
import { gfmTableToMarkdown } from 'mdast-util-gfm-table';

// Add to the md() function:
if (type === 'a') {
  return { type: 'link', url: props?.href || '', children: kids };
}

if (type === 'code') {
  // Extract text content from children for inline code
  const extractText = (children: any[]): string => {
    return children.map(child => {
      if (typeof child === 'string') return child;
      if (child?.value) return child.value;
      if (child?.children) return extractText(child.children);
      return '';
    }).join('');
  };
  return { type: 'inlineCode', value: extractText(kids) };
}

if (type === 'em') {
  return { type: 'emphasis', children: kids };
}

if (type === 'blockquote') {
  return { type: 'blockquote', children: kids };
}

// GFM Table support
if (type === 'table') {
  return { type: 'table', children: kids };
}

if (type === 'thead') {
  // For simple tables without thead, we'll handle this in tbody
  return kids;
}

if (type === 'tbody') {
  return kids;
}

if (type === 'tr') {
  return { type: 'tableRow', children: kids };
}

if (type === 'td' || type === 'th') {
  return { type: 'tableCell', children: kids };
}

// Update renderToMarkdown to use GFM table extension:
export function renderToMarkdown(element: any): string {
  if (element?.type === 'root') {
    return toMarkdown(element as Root, {
      extensions: [gfmTableToMarkdown()]
    });
  }

  if (element?.type) {
    return toMarkdown({ type: 'root', children: [element] } as Root, {
      extensions: [gfmTableToMarkdown()]
    });
  }

  if (Array.isArray(element)) {
    return toMarkdown({ type: 'root', children: element.filter(e => e?.type) } as Root, {
      extensions: [gfmTableToMarkdown()]
    });
  }

  return String(element || '');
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
    "mdast-util-to-markdown": "2.1.2",
    "mdast-util-gfm-table": "2.0.0"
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

### Challenge 1: GFM Tables in JSX

We're using GFM (GitHub Flavored Markdown) tables instead of HTML tables. The mdast-util-gfm-table extension handles the rendering.

**Solution**: Use standard JSX table elements (`<table>`, `<tr>`, `<td>`) which get mapped to mdast table nodes. The GFM table extension handles proper escaping and formatting.

### Challenge 2: Nested Lists with Blockquotes

The current Nushell format creates a specific indented structure. With proper mdast, we'll get a slightly different but semantically correct output.

**Original format**: `* [name](url)\n  * > description`
**New format**: Properly nested list with blockquote

**Solution**: Use proper JSX nesting that produces valid mdast:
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

For gists, we need links that contain inline code: `` [`filename`](url) ``

**Solution**: The mdast structure properly handles inline code as children of links:
```tsx
<a href={gist.html_url}>
  <code>{file.filename}</code>
</a>
```

The key is that `<code>` gets converted to an `inlineCode` node that can be a child of the `link` node.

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
- `repos.json` and `gists.json` - Data format stays the same
- `refresh-github-data.py` - Python script unchanged
- `do.nu` setup, refresh-repos, refresh-gists functions

**Replace:**
- `README.template.md` → JSX component (full document generation)
- Nushell formatting functions → JSX components
- String manipulation → JSX templating with mdast
- Manual escaping → Automatic via mdast
- HTML tables → GFM Markdown tables

**New:**
- TypeScript type safety
- Component-based architecture
- JSX as the templating language
- mdast for proper Markdown generation
- No string concatenation or manual escaping

## Future Enhancements

Once the basic rewrite is complete, consider:
1. Add tests for components
2. Split template into JSX (eliminate string replacement)
3. Add date/timestamp to generated README
4. Add statistics (total repos, total gists, etc.)
5. Support filtering repos by topic/language
6. Generate table of contents
7. Add GitHub Actions workflow status badges (was in wish list previously)
