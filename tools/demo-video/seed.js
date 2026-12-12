// Demo-Lernstand für Screenshots/Video
function dk(off){const d=new Date();d.setDate(d.getDate()+off);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
const done={},review={},best={},practice={},badges={};
['g1','g2','g3','g4','g5','g6'].forEach((id,i)=>{done[id]={date:dk(-14+i*2)};review[id]={level:i<2?2:i<4?1:0,due:i===2||i===4?dk(0):dk(3+i),last:dk(-2)};});
[[ 'g2:1',3],['g3:1',2],['g3:2',3],['g5:1',3],['g6:1',2],['g4:1',1]].forEach(([k,s])=>best[k]={stars:s,score:80+s*5,bpm:k.startsWith('g3')?85:undefined});
best['ear:ton:0']={stars:3,score:100};
for(let i=-6;i<=0;i++){ if(i===-3) continue; practice[dk(i)]=(i===0?14:[22,31,26,0,40,24][i+6])*60; }
['first-lesson','first-3star','ear-3star','first-review'].forEach(b=>badges[b]=dk(-3));
window.__SEED={settings:{naming:'de',labels:'targets',showStaff:true,showTab:true,showNames:true,latencyMs:0,sensitivity:0.012,octaveTolerant:false,testMode:true,deviceId:'',tempoLadder:true,weekGoalDays:5,dailyGoalMin:20},done,stepDone:{},practice,last:'g7',lastBackup:0,best,review,badges,ear:{ton:1,motiv:0}};
if(!sessionStorage.getItem('seeded')){localStorage.setItem('bass-lehrer-v1',JSON.stringify(window.__SEED));sessionStorage.setItem('seeded','1');}
