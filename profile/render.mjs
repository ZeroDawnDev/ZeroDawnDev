import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const config=JSON.parse(await fs.readFile('profile/config.json','utf8'));
let live=null;
try { live=JSON.parse(await fs.readFile('profile/data/github.json','utf8')); } catch {}
const sample={commits:128, pullRequests:12, issues:9, stars:37, repos:8, followers:64,
  contributionCalendar:{totalContributions:842,weeks:[]},languages:[{name:'Python',size:62},{name:'TypeScript',size:23},{name:'JavaScript',size:9},{name:'CSS',size:6}]};
const data=live||sample;
const sampleMark=live?'':'<text x="1190" y="34" class="sample">SAMPLE DATA</text>';
const colors={light:{bg:'#FBF3EC',border:'#EAD3CC',text:'#1E0B0C',muted:'#7A5E5A',sq:['#F1E2DD','#F7C6BF','#F08A80','#E1141A','#9A0B10']},
dark:{bg:'#140A0B',border:'#2E1A1C',text:'#FBF3EC',muted:'#A98F8B',sq:['#24100F','#5A0D12','#9A1218','#E1141A','#FF5A5E']}};
const W=1280,H=420,half=630;
const cards=[];
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
function sq(x,y,size,level=1,delay=0,extra=''){return `<rect class="sq" x="${x}" y="${y}" width="${size}" height="${size}" rx="2" style="--level:${level};--delay:${delay}s" ${extra}/>`;}
function cardSvg(title,w,h,body,opts={}) {
  const svg=(mode)=>{const c=colors[mode];return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <style>
  @font-face{font-family:JB;src:url(data:font/woff2;base64,${opts.font||''}) format('woff2');font-weight:400}
  :root{--bg:${c.bg};--border:${c.border};--text:${c.text};--muted:${c.muted};--sq0:${c.sq[0]};--sq1:${c.sq[1]};--sq2:${c.sq[2]};--sq3:${c.sq[3]};--sq4:${c.sq[4]}}
  *{font-family:JB,'Courier New',monospace} .bg{fill:var(--bg);stroke:var(--border);stroke-width:2}
  .t{fill:var(--text)}.m{fill:var(--muted)}.sample{fill:var(--muted);font-size:13px}
  .sq{fill:var(--sq${'4'});opacity:1;animation:pop 12s infinite;animation-delay:var(--delay)}
  @keyframes pop{0%,8%{opacity:0;transform:scale(.2)}18%,78%{opacity:1;transform:scale(1)}90%,100%{opacity:0;transform:scale(.2)}}
  .sweep{animation:sweep 12s infinite}@keyframes sweep{0%,35%{opacity:0;transform:translateX(-60px)}48%,68%{opacity:.25;transform:translateX(600px)}78%,100%{opacity:0}}
  @media(prefers-reduced-motion:reduce){.sq,.sweep{animation:none;opacity:1;transform:none}}
  </style><rect class="bg" x="1" y="1" width="${w-2}" height="${h-2}" rx="18"/>${body}</svg>`;};
  return {title,w,h,light:svg('light'),dark:svg('dark')};
}
function text(x,y,value,size=20,cls='t'){return `<text x="${x}" y="${y}" class="${cls}" font-size="${size}">${esc(value)}</text>`;}
function grid(x,y,cols,rows,size,gap,seed='grid'){let out='';for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){let n=(c*17+r*31+seed.length*7)%5;out+=sq(x+c*(size+gap),y+r*(size+gap),size,n,(r*cols+c)*.012);}return out;}
function make(title,w,h,body,alt){cards.push({...cardSvg(title,w,h,body),alt});}
const head=grid(40,45,40,40,6,2,'face')+text(370,130,config.name,52)+text(370,180,config.role,22,'m')+text(370,220,config.location,20,'m')+text(40,390,'ZERO / DAWN     •     LEARN. EXPERIMENT. FAIL. REBUILD.',16,'m')+sampleMark;
make('header',1280,420,head,`${config.name} — ${config.role}, ${config.location}`);
let about=text(34,46,'$ git log --graph --oneline',20); config.about.forEach((a,i)=>{let hash=crypto.createHash('sha1').update(a.message).digest('hex').slice(0,7);about+=sq(50,70+i*70,10,3,i*.1)+text(72,85+i*70,`* ${hash} ${i===0?'(HEAD -> main) ':''}${a.message}`,17)+text(72,108+i*70,a.date,12,'m');});make('about',1280,390,about,'Recent work and learning as a commit log');
let stack=text(32,38,'STACK / TOOLBOX',20);config.stack.forEach((s,i)=>{let x=30+(i%8)*153,y=65+Math.floor(i/8)*135;stack+=`<rect x="${x}" y="${y}" width="132" height="110" rx="9" fill="var(--sq1)" stroke="var(--border)"/>`+text(x+12,y+65,s,14);});make('stack',1280,350,stack,'Technology stack tiles');
let stats=text(24,35,'ACTIVITY / STATS',18)+sampleMark;[['COMMITS',data.commits],['PULL REQUESTS',data.pullRequests],['ISSUES',data.issues],['STARS',data.stars],['REPOS',data.repos]].forEach(([n,v],i)=>{let x=25+i*116, height=Math.max(16,Math.log10(Number(v)+1)*75);stats+=`<rect x="${x}" y="${150-height}" width="75" height="${height}" fill="var(--sq3)"/>`+text(x,130-height,Number(v).toLocaleString(),18)+text(x,175,n,11,'m');});make('stats',630,220,stats,'GitHub commits, pull requests, issues, stars and repositories');
let langs=data.languages.slice(0,4), total=langs.reduce((s,l)=>s+l.size,0)||1, language=text(24,30,'LANGUAGES',18)+sampleMark;let index=0;for(let i=0;i<100;i++){let pct=langs.reduce((s,l)=>s+l.size/total*100,0);let level=i<pct?3:0;language+=sq(25+(i%10)*20,48+Math.floor(i/10)*17,14,level,i*.006);}langs.forEach((l,i)=>language+=text(250,65+i*35,`${l.name}  ${Math.round(l.size/total*100)}%`,14));make('languages',630,220,language,'Language composition grid and legend');
let streak=grid(28,45,53,7,14,3,'year')+text(900,70,`${data.contributionCalendar.totalContributions||sample.contributionCalendar.totalContributions}`,38)+text(900,100,'CONTRIBUTIONS',14,'m')+text(900,160,'CURRENT STREAK',14,'m')+text(900,190,'—',24)+text(900,245,'LONGEST STREAK',14,'m')+text(900,275,'—',24)+sampleMark;make('streak',1280,320,streak,'Annual contribution grid and streak summary');
make('projects-heading',1280,100,text(30,55,'SELECTED PROJECTS / REPOSITORIES',24)+text(30,80,'Research systems • tools • experiments',14,'m'),'Selected projects heading');
config.projects.forEach((p,i)=>{let body=text(25,38,p.name,20)+text(25,70,p.description.slice(0,72),12,'m')+text(25,100,p.description.slice(72,140),12,'m')+text(25,140,`● ${p.language}`,14)+text(25,175,p.tags.join('  /  '),12,'m');make('project-'+i,630,205,body,p.name+': '+p.description);});
config.links.forEach((l,i)=>make('link-'+i,300,105,text(30,60,`□  ${l.label}`,20)+text(30,85,l.url.replace(/^https?:\/\//,'').slice(0,30),10,'m'),`${l.label} link card`));
make('footer',1280,120,text(30,45,'$ git push origin main',18)+grid(30,62,70,1,12,3,'push')+text(950,90,'Everything up-to-date',16,'m'),'Git push status footer');
await fs.mkdir('profile/cards',{recursive:true});
for(const c of cards){for(const mode of ['light','dark'])await fs.writeFile(`profile/cards/${c.title}-${mode}.svg`,c[mode]);}
let readme=`# ${config.name} / ${config.username}\n\n`;
function picture(name,alt,width){return `<picture>\n  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">\n  <img src="profile/cards/${name}-light.svg" alt="${esc(alt)}" width="${width}">\n</picture>\n`;}
readme+=picture('header',`${config.name} profile header`, '100%')+'\n'+picture('about','About and recent commit log','100%')+'\n'+picture('stack','Technology stack','100%')+'\n';
readme+='<p align="center">\n'+picture('stats','GitHub activity statistics','49%')+picture('languages','Programming language grid','49%')+'</p>\n';
readme+=picture('streak','Annual contribution graph and streaks','100%')+'\n'+picture('projects-heading','Selected projects heading','100%')+'\n';
for(let i=0;i<config.projects.length;i++){readme+=`<a href="${esc(config.projects[i].url)}">\n<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/project-${i}-dark.svg"><img src="profile/cards/project-${i}-light.svg" alt="${esc(config.projects[i].name+' project card')}" width="49%"></picture></a>\n`;}
readme+='\n<p align="center">\n';for(let i=0;i<config.links.length;i++)readme+=`<a href="${esc(config.links[i].url)}"><picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/link-${i}-dark.svg"><img src="profile/cards/link-${i}-light.svg" alt="${esc(config.links[i].label+' link')}" width="23%"></picture></a>\n`;readme+='</p>\n'+picture('footer','Git push terminal footer','100%');
await fs.writeFile('README.md',readme);
console.log(`Rendered ${cards.length*2} SVG card variants and README.md`);
