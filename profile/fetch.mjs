import fs from 'node:fs/promises';
import path from 'node:path';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch.');
  process.exit(0);
}
const config = JSON.parse(await fs.readFile(new URL('./config.json', import.meta.url), 'utf8'));
const query = `query($login:String!){ user(login:$login){
  name login avatarUrl followers{totalCount} starredRepositories{totalCount}
  contributionsCollection(from:"2026-01-01T00:00:00Z",to:"2026-12-31T23:59:59Z"){
    contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}
  }
  repositories(first:100,ownerAffiliations:OWNER, orderBy:{field:UPDATED_AT,direction:DESC}){
    totalCount nodes{name url description stargazerCount forkCount primaryLanguage{name color}
      languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}
      defaultBranchRef{target{... on Commit{history(first:10){nodes{oid messageHeadline committedDate}}}}}
    }
  }
  pullRequests(first:100,states:MERGED){totalCount}
  issues(first:100,states:CLOSED){totalCount}
}}`;
const response = await fetch('https://api.github.com/graphql', {
  method:'POST', headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
  body:JSON.stringify({query,variables:{login:config.username}})
});
if (!response.ok) throw new Error(`GitHub GraphQL failed: ${response.status} ${await response.text()}`);
const result = await response.json();
if (result.errors) throw new Error(JSON.stringify(result.errors));
const user = result.data.user;
const repos = user.repositories.nodes;
const commits = repos.reduce((sum,r)=>sum+(r.defaultBranchRef?.target?.history?.nodes?.length||0),0);
const prs = user.pullRequests.totalCount, issues = user.issues.totalCount;
const stars = repos.reduce((sum,r)=>sum+r.stargazerCount,0);
const languageSizes = {};
for (const repo of repos) for (const edge of repo.languages.edges)
  languageSizes[edge.node.name]=(languageSizes[edge.node.name]||0)+edge.size;
const out = {
 fetchedAt:new Date().toISOString(), username:user.login, followers:user.followers.totalCount,
 stars, repos:user.repositories.totalCount, commits, pullRequests:prs, issues,
 contributionCalendar:user.contributionsCollection.contributionCalendar,
 languages:Object.entries(languageSizes).sort((a,b)=>b[1]-a[1]).map(([name,size])=>({name,size})),
 repositories:repos.map(r=>({name:r.name,url:r.url,description:r.description||'',stars:r.stargazerCount,
   language:r.primaryLanguage?.name||'Unknown',color:r.primaryLanguage?.color||'#888888',
   tags:[],commits:r.defaultBranchRef?.target?.history?.nodes||[]})),
};
await fs.mkdir('profile/data',{recursive:true});
await fs.writeFile('profile/data/github.json',JSON.stringify(out,null,2));
console.log(`Saved public GitHub data for ${user.login}`);
