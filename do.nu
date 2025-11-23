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

    # Format the Markdown snippets from the GitHub JSON data
    let repos_table = open repos.json | format_html_repo_listing_table
    let repos_list = open repos.json | format_md_repo_listing_list
    let gists = open gists.json | format_md_gist_listing

    # Stamp out the README.md file from the template.
    (open --raw README.template.md
      | str replace '%REPOS_TABLE%' $repos_table
      | str replace '%REPOS_LIST%' $repos_list
      | str replace '%GISTS%' $gists
      | save --force README.md)

    print "README.md was generated. Its contents (abbreviated):"
    head README.md
    print "\n...skipped..."

    tail README.md
}

# Format a Markdown link given a description and a URL
def format_md_link [desc: string, url: string]: nothing -> string {
    $"[($desc)]\(($url))"
}

# Format a Markdown listing of GitHub repos (sorted alphabetically, excludes archived and forked repos)
def format_md_repo_listing_list []: list -> string {
    $in
    | where archived == false
    | where fork == false
    | sort-by name
    | each {|repo|
        let link = (format_md_link $repo.name $repo.html_url)
        $"* ($link)\n  * > ($repo.description)"
      }
    | str join "\n"
}

# Generate an HTML table listing of GitHub repos (5 columns per row)
def format_html_repo_listing_table []: list -> string {
    let rows = (
        where $it.archived == false and $it.fork == false
        | sort-by name
        | each { |repo|
            let short_name = $repo.name | str replace --all '-playground' ''
            {
                tag: td
                content: [{
                    tag: a
                    attributes: {href: $repo.html_url}
                    content: [$short_name]
                }]
            }
          }
        | chunks 5
        | each {|cells|
            {tag: tr content: $cells}
          }
    )

    {tag: table content: $rows} | to xml --indent 4
}

# Format a Markdown listing of GitHub gists
def format_md_gist_listing []: list -> string {
    each { |gist|
        let link = format_md_link $gist.description $gist.html_url
        $"* ($link)"
      }
    | str join "\n"
}
