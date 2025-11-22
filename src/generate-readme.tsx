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
        This is my{' '}
        <a href="https://docs.github.com/en/free-pro-team@latest/github/setting-up-and-managing-your-github-profile/managing-your-profile-readme">
          GitHub "profile README"
        </a>
        .{'\n'}
        It is generated from TypeScript and JSX. For details, see the{' '}
        <a href="https://github.com/dgroomes/dgroomes/blob/main/README-2.md">project notes</a>.
      </p>

      <h2>My Repositories</h2>

      <p>
        Below is my personal fleet of{' '}
        <a href="https://github.com/dgroomes?tab=repositories">repositories</a>
        . It excludes <em>archived</em> repos.
      </p>

      {ReposTable({ repos })}

      {ReposList({ repos })}

      <h2>My Gists</h2>

      <p>
        Below is a list of{' '}
        <a href="https://gist.github.com/dgroomes">my gists</a>.
      </p>

      {GistsList({ gists })}
    </document>
  );
}

const markdown = renderToMarkdown(README());
writeFileSync('./README.md', markdown);

console.log('README.md was generated.');
