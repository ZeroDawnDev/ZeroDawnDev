import { readFile, writeFile, mkdir } from 'node:fs/promises';
const { username } = JSON.parse(await readFile('profile/config.json', 'utf8'));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN, skipping fetch.'); process.exit(0); }

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST', headers: { authorization: `bearer ${token}` },
    body: JSON.stringify({ query, variables })
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  return json.data.user;
}

const user = await gql(`query($u:String!){user(login:$u){
  followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{totalCommitContributions
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount weekday}}}}}}`, { u: username });

let repos = [], after = null, page;
do {
  ({ repositories: page } = await gql(`query($u:String!,$a:String){user(login:$u){
    repositories(first:100,after:$a,ownerAffiliations:OWNER,isFork:false,privacy:PUBLIC,orderBy:{field:PUSHED_AT,direction:DESC}){
      totalCount pageInfo{hasNextPage endCursor}
      nodes{name url description primaryLanguage{name} repositoryTopics(first:3){nodes{topic{name}}} stargazerCount languages(first:20){edges{size node{name}}}}}}}`, { u: username, a: after }));
  repos.push(...page.nodes); after = page.pageInfo.endCursor;
} while (page.pageInfo.hasNextPage);

const languages = {};
for (const r of repos) for (const e of r.languages.edges) if (e.node.name !== 'Jupyter Notebook') languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;
const cc = user.contributionsCollection;
await mkdir('profile/data', { recursive: true });
await writeFile('profile/data/github.json', JSON.stringify({
  commits: cc.totalCommitContributions, prs: user.pullRequests.totalCount, issues: user.issues.totalCount,
  stars: repos.reduce((s, r) => s + r.stargazerCount, 0), repos: page.totalCount,
  followers: user.followers.totalCount, languages,
  projects: repos.filter(r => r.name.toLowerCase() !== username.toLowerCase()).map(r => ({
    name: r.name, link: r.url, description: r.description ?? '',
    language: r.primaryLanguage?.name ?? '', tags: r.repositoryTopics.nodes.map(t => t.topic.name)
  })),
  total: cc.contributionCalendar.totalContributions,
  weeks: cc.contributionCalendar.weeks.map(w => w.contributionDays)
}, null, 1));
console.log('Saved profile/data/github.json');
