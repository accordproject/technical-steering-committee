import * as fs from 'fs';

if(!process.env['GITHUB_PAT']) {
  throw new Error('GITHUB_PAT environment variable must be set to a user personal access token.')
}

// Automation accounts that GitHub reports as ordinary users rather than bots
const AUTOMATION_ACCOUNTS = ['claude', 'mttrbrts-agent', 'snyk-bot'];

/**
 * Fetch every page of a GitHub API list
 */
async function getAll(path: string): Promise<any[]> {
  const items = [];
  const separator = path.includes('?') ? '&' : '?';
  for (let page = 1; ; page++) {
    const response = await fetch(`https://api.github.com/${path}${separator}per_page=100&page=${page}`, {
      method: "GET",
      headers: {
        Authorization: `token ${process.env['GITHUB_PAT']}`
      }
    });
    // GitHub returns 204 (contributors) or 409 (commits) for an empty repository
    if (response.status === 204 || response.status === 409) {
      return items;
    }
    if (!response.ok) {
      throw new Error(`GET ${path} failed: ${response.status} ${response.statusText}`);
    }
    const batch = await response.json();
    items.push(...batch);
    if (batch.length < 100) {
      return items;
    }
  }
}

async function getRepos() {
  return getAll('orgs/accordproject/repos');
}

async function getRepoContributors(repo: string) {
  return getAll(`repos/accordproject/${repo}/contributors`);
}

/**
 * Get the logins of the authors and co-authors of every commit on the default
 * branch. The contributors API does not include co-authors.
 */
async function getRepoCommitAuthors(repo: string): Promise<string[]> {
  const query = `query($repo: String!, $cursor: String) {
    repository(owner: "accordproject", name: $repo) {
      defaultBranchRef { target { ... on Commit {
        history(first: 100, after: $cursor) {
          pageInfo { hasNextPage endCursor }
          nodes { authors(first: 100) { nodes { user { login } } } }
        }
      } } }
    }
  }`;
  const logins: string[] = [];
  let cursor = null;
  while (true) {
    const response = await fetch('https://api.github.com/graphql', {
      method: "POST",
      headers: {
        Authorization: `bearer ${process.env['GITHUB_PAT']}`
      },
      body: JSON.stringify({ query, variables: { repo, cursor } })
    });
    if (!response.ok) {
      throw new Error(`Commit authors query for ${repo} failed: ${response.status} ${response.statusText}`);
    }
    const { data, errors } = await response.json();
    if (errors) {
      throw new Error(`Commit authors query for ${repo} failed: ${JSON.stringify(errors)}`);
    }
    // An empty repository has no default branch
    const history = data.repository.defaultBranchRef?.target.history;
    if (!history) {
      return logins;
    }
    // Authors whose email is not linked to a GitHub account have no user
    logins.push(...history.nodes.flatMap(c => c.authors.nodes).filter(a => a.user).map(a => a.user.login));
    if (!history.pageInfo.hasNextPage) {
      return logins;
    }
    cursor = history.pageInfo.endCursor;
  }
}

async function getRepoCommits(repo: any, since: string): Promise<[any, any[]]> {
  return [repo, await getAll(`repos/accordproject/${repo.name}/commits?since=${since}`)];
}

/**
 * Write the contributors to all Accord Project repositories,
 * including co-authors and excluding forks and bots,
 * in Helios Voting fomat to a CSV file:
 * github,<GH_USER_ID>
 * This file can then be uploaded to Helios Voting to create a
 * ballot via CSV upload.
 */
async function writeContributorsToCsv() {
  const repos = (await getRepos()).filter(repo => !repo.fork);
  const names = new Set<string>();
  const excluded = new Set(AUTOMATION_ACCOUNTS);
  for (const repo of repos) {
    for (const contributor of await getRepoContributors(repo.name)) {
      (contributor.type === 'Bot' ? excluded : names).add(contributor.login);
    }
    for (const login of await getRepoCommitAuthors(repo.name)) {
      names.add(login);
    }
  }
  const uniq = [...names].filter(name => !excluded.has(name)).sort();
  const lines = uniq.map( githubId => `github,${githubId}`);
  fs.writeFileSync("contributors.csv", lines.join('\n'));
  console.log('Created file contributors.csv.');
}

/**
 * Write a CSV file listing all merged commits in the last week
 */
 async function writeRecentCommitsToCsv() {
  const repos = await getRepos();
  const lastWeek = new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000);
  const results: [any, any[]][] = [];
  for (const repo of repos) {
    results.push(await getRepoCommits(repo, lastWeek.toISOString()));
  }
  const names = results.flatMap(([repo, commits]) => commits.map(c => `${repo.full_name},${c.commit.message.split('\n')[0]},${c.author?.login ?? ''},${c.html_url}`));
  fs.writeFileSync("recentCommits.csv", names.join('\n'));
  console.log('Created file recentCommits.csv.');
}

// Requests run one at a time to stay within GitHub's concurrent request limit
async function main() {
  await writeRecentCommitsToCsv();
  await writeContributorsToCsv();
}

main();