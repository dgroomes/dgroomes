/** @jsx md */
import { md, Fragment } from './jsx-to-markdown';
import type { Repo, Gist } from './types';

// Utility function to chunk an array into smaller arrays of a specified size
export function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// Component: Renders a GFM table with repos in 5-column rows
export function ReposTable({ repos }: { repos: Repo[] }) {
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

// Component: Renders a Markdown list of repos with descriptions in blockquotes
export function ReposList({ repos }: { repos: Repo[] }) {
  const filteredRepos = repos
    .filter(r => !r.archived && !r.fork)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <ul>
      {filteredRepos.map(repo => (
        <li key={repo.name}>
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

// Component: Renders a Markdown list of gists
export function GistsList({ gists }: { gists: Gist[] }) {
  return (
    <ul>
      {gists.map(gist => {
        const firstFilename = Object.keys(gist.files)[0];
        const file = gist.files[firstFilename];
        return (
          <li key={gist.html_url}>
            <a href={gist.html_url}>
              <code>{file.filename}</code>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
