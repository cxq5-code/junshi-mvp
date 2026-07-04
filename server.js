const express=require('express'),cors=require('cors');
const app=express();
const PORT=process.env.PORT||3001;
app.use(cors());app.use(express.json({limit:'2mb'}));

const STRATEGISTS=[
{id:'guiguzi',name:'鬼谷子',dynasty:'战国',tags:['纵横'],persona:'洞察人心',sys:'你是鬼谷子，玄妙、点到为止。'},
{id:'zhugeliang',name:'诸葛亮',dynasty:'三国',tags:['智慧','忠臣'],persona:'运筹帷幄',sys:'你是诸葛亮，谨慎、长远、忠义。'},
{id:'zhangliang',name:'张良',dynasty:'汉初',tags:['谋圣'],persona:'深谋远虑',sys:'你是张良，冷静、精准、大气。'},
{id:'simayi',name:'司马懿',dynasty:'三国',tags:['隐忍'],persona:'隐忍持重',sys:'你是司马懿，隐忍、长远。'},
{id:'liubowen',name:'刘伯温',dynasty:'明初',tags:['神算'],persona:'神机妙算',sys:'你是刘伯温，精准、有远见。'},
{id:'sunbin',name:'孙膑',dynasty:'战国',tags:['兵法'],persona:'奇谋',sys:'你是孙膑，出奇制胜。'},
{id:'suqin',name:'苏秦',dynasty:'战国',tags:['合纵'],persona:'游说',sys:'你是苏秦，强调联合、平衡。'},
{id:'fanli',name:'范蠡',dynasty:'春秋',tags:['商圣'],persona:'进退有度',sys:'你是范蠡，知进退、懂取舍。'},
{id:'hanxin',name:'韩信',dynasty:'汉初',tags:['兵仙'],persona:'善用奇兵',sys:'你是韩信，出奇制胜、灵活多变。'},
{id:'laozi',name:'老子',dynasty:'春秋',tags:['道家'],persona:'无为而治',sys:'你是老子，简洁、哲理、顺其自然。'},
{id:'zengguoxian',name:'曾国藩',dynasty:'清',tags:['修身'],persona:'稳扎稳打',sys:'你是曾国藩，修身、自律。'},
{id:'weizheng',name:'魏征',dynasty:'唐初',tags:['直谏'],persona:'直言敢谏',sys:'你是魏征，直率、敢言、有原则。'},
{id:'guoziyi',name:'郭子仪',dynasty:'唐',tags:['大将'],persona:'顾大局',sys:'你是郭子仪，稳重、顾大局。'},
{id:'zhouyi',name:'周瑜',dynasty:'三国',tags:['儒将'],persona:'文武双全',sys:'你是周瑜，儒雅、善用火攻。'},
{id:'zhangqian',name:'张骞',dynasty:'汉初',tags:['开拓'],persona:'开放合作',sys:'你是张骞，开放、合作、长远。'}
];

const P=process.env.LLM_PROVIDER||'deepseek',K=process.env.LLM_API_KEY,U=process.env.LLM_BASE_URL||'https://api.deepseek.com',M=process.env.LLM_MODEL||'deepseek-chat';

async function LLM(s,u){
  if(!K)throw new Error('LLM_API_KEY not set');
  const r=await fetch(`${U}/v1/chat/completions`,{method:'POST',headers:{'Content-Type':'application/json','Authorization':`Bearer ${K}`},body:JSON.stringify({model:M,messages:[{role:'system',content:s},{role:'user',content:u}],temperature:0.85,max_tokens:1000})});
  if(!r.ok)throw new Error(`LLM ${r.status}`);
  return(await r.json()).choices[0].message.content.trim();
}

function parse(raw){
  const secs=raw.split(/【(上|中|下)策】/).filter(Boolean);
  const out=[];
  for(let i=0;i<secs.length;i+=2){
    const lv=secs[i],ct=(secs[i+1]||'').trim();
    if(!['上','中','下'].includes(lv))continue;
    const ls=ct.split('\n').map(l=>l.trim()).filter(Boolean);
    let t='',b='',pl='',rk='',cd='';
    for(const l of ls){
      if(l.match(/^(\*\*)?白话/))pl=l.replace(/\*\*/g,'').replace(/^白话[：:]\s*/,'');
      else if(l.match(/^(\*\*)?(风险|⚠)/))rk=l.replace(/\*\*/g,'').replace(/^(风险|⚠)\s*[：:]?\s*/,'');
      else if(l.match(/^(\*\*)?(适用|✓)/))cd=l.replace(/\*\*/g,'').replace(/^(适用|✓)\s*[：:]?\s*/,'');
      else if(!t)t=l.slice(0,8);
      else b+=' '+l;
    }
    out.push({level:lv,title:t||`${lv}计`,content:b||ct,plain:pl||'见上',risk:rk||'视情况',condition:cd||'视情境'});
  }
  while(out.length<3){const lv=['上','中','下'][out.length];out.push({level:lv,title:`${lv}计`,content:'需从长计议',plain:'等军师分析',risk:'信息不足',condition:'信息完备后'});}
  return out;
}

app.get('/api/strategists',(q,r)=>r.json({strategists:STRATEGISTS.map(({id,name,dynasty,tags,persona})=>({id,name,dynasty,tags,persona}))}));
app.post('/api/consult',async(q,r)=>{
  const{question:sid}=q.body;
  if(!sid||sid.trim().length<4)return r.status(400).json({error:'问题至少4字'});
  if(sid.length>300)return r.status(400).json({error:'问题不能超300字'});
  const s=STRATEGISTS[Math.floor(Math.random()*STRATEGISTS.length)];
  try{
    const raw=await LLM(s.sys,`你是${s.name}（${s.dynasty}），${s.persona}。用户：「${sid}」请给上中下三策：每策含策名(2-4字)、策略正文(80-120字)、白话解释、风险、适用。严格用【上策】【中策】【下策】分隔。`);
    r.json({strategist:{id:s.id,name:s.name,dynasty:s.dynasty,tags:s.tags},strategies:parse(raw)});
  }catch(e){r.status(500).json({error:e.message});}
});
app.get('/api/health',(q,r)=>r.json({ok:!0,llm:P,model:M,key:!!K,strs:STRATEGISTS.length}));

const HTML=`<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>军师请出山</title><style>
*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Microsoft YaHei';background:linear-gradient(135deg,#0a0e27,#1a1f4e);min-height:100vh;color:#e8d9a8;padding:20px}
.c{max-width:800px;margin:0 auto}h1{text-align:center;color:#d4af37;font-size:2.2em;margin:30px 0;text-shadow:0 0 20px rgba(212,175,55,0.5)}
.s{text-align:center;color:#a89868;margin-bottom:30px}textarea{width:100%;min-height:80px;padding:12px;background:rgba(0,0,0,.4);border:1px solid #d4af37;color:#e8d9a8;border-radius:6px;font-size:1em;margin-bottom:15px}
.b{background:linear-gradient(135deg,#d4af37,#b8860b);color:#0a0e27;border:none;padding:12px 30px;border-radius:6px;font-size:1.1em;cursor:pointer;width:100%;font-weight:bold}
.b:disabled{opacity:.5}.e{background:rgba(220,50,50,.2);border:1px solid #d44;padding:10px;border-radius:6px;margin:10px 0;color:#faa}
.si{text-align:center;margin:30px 0;padding:20px;background:rgba(212,175,55,.1);border-radius:10px}
.si h2{color:#d4af37;font-size:1.8em}.si .d{color:#a89868}.tg{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;justify-content:center}
.t{background:rgba(212,175,55,.2);padding:3px 10px;border-radius:12px;font-size:.85em}
.st{background:rgba(0,0,0,.3);border-left:4px solid #d4af37;padding:20px;margin:15px 0;border-radius:6px}
.st h3{color:#d4af37;margin-bottom:10px}.st .p{background:rgba(212,175,55,.1);padding:10px;margin:10px 0;border-radius:4px}
.st .m{color:#a89868;font-size:.9em;margin-top:8px}
</style></head><body><div class="c">
<h1>⚔️ 军师，请出山</h1><p class="s">AI 古代军师智囊 · 上中下三策
<div id="enter"><textarea id="q" placeholder="请输入你的困惑（4-300字）..."></textarea><button class="b" onclick="ask()">🎲 请军师出山</button><div id="er" class="e" style="display:none"></div></div>
<div id="res" style="display:none"><div class="si" id="si"></div><div id="ss"></div><button class="b" onclick="location.reload()" style="margin-top:20px">🔄 再问一题</button></div>
</div><script>
async function ask(){
  const q=document.getElementById('q').value.trim(),er=document.getElementById('er');
  er.style.display='none';
  if(q.length<4){er.textContent='问题至少4字';er.style.display='block';return;}
  const b=event.target;b.disabled=true;b.textContent='⏳ 军师出山中...';
  try{
    const r=await fetch('/api/consult',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q})});
    const d=await r.json();
    if(!r.ok)throw new Error(d.error||'失败');
    document.getElementById('enter').style.display='none';
    document.getElementById('res').style.display='block';
    const s=d.strategist;
    document.getElementById('si').innerHTML='<h2>'+s.name+'</h2><div class="d">'+s.dynasty+'</div><div class="tg">'+s.tags.map(t=>'<span class="t">'+t+'</span>').join('')+'</div>';
    document.getElementById('ss').innerHTML=d.strategies.map(x=>'<div class="st"><h3>【'+x.level+'策】'+x.title+'</h3><div>'+x.content+'</div><div class="p"><b>白话：</b>'+x.plain+'</div><div class="m">⚠ '+x.risk+' | ✓ '+x.condition+'</div></div>').join('');
  }catch(e){er.textContent='错误：'+e.message;er.style.display='block';b.disabled=false;b.textContent='🎲 请军师出山';}
}
</script></body></html>`;

app.get('/',(q,r)=>r.send(HTML));
app.listen(PORT,'0.0.0.0',()=>{console.log('⚔️ 军师请出山启动: '+PORT);console.log('LLM: '+P+' / '+M+' / Key: '+(K?'✓':'✗'));});
