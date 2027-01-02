// node fx.mjs <file with lines «page|title start» TAB fixes…>  : puts «> a => b» lines under the article of that page of the volume
import fs from "node:fs"; const [vol,file]=process.argv.slice(2); const f="O:/Whispers/Bio-DataBase/scripts/datos/taller/harmonist-indice.txt";
let L=fs.readFileSync(f,"utf8").replace(/\r\n/g,"\n").split("\n"); let miss=0;
for(const row of fs.readFileSync(file,"utf8").split(/\r?\n/).filter(Boolean)){ const m=/^(\d+)(?:\/(.+?))? (>[~=]?) (.*)$/.exec(row); if(!m){console.log("??",row);continue;} const [,p,tt,mark,rest]=m; let v="",at=-1; L.forEach((l,i)=>{const h=/^## (\d\d)-/.exec(l); if(h)v=h[1]; if(v===vol&&l.startsWith(p+" ")&&(!tt||l.includes(tt))&&at<0)at=i;}); if(at<0){console.log("no hay",row);continue;} let k=at+1; while(L[k]?.startsWith(">"))k++; const line=`${mark} ${rest}`; if(!L.slice(at,k).includes(line)) L.splice(k,0,line); }
fs.writeFileSync(f,L.join("\n"));
