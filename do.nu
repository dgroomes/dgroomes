const DIR = path self | path dirname

export def --env setup [] {
    $env.GITHUB_PAT = input --suppress-output "GitHub PAT: "
}

export def refresh-repos [] {
    cd $DIR
    python3 refresh-github-data.py repos
}

export def refresh-gists [] {
    cd $DIR
    python3 refresh-github-data.py gists
}

# Generate a GitHub "profile README" with a listing of all public repos and gists sorted alphabetically
# ascending.
#
# Requires a copy of the repo data and gists data.
#
export def generate-readme [] {
    cd $DIR
    bun run src/generate-readme.tsx
}
