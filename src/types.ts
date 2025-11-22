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
