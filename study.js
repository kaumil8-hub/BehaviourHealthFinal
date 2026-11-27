'use strict';
const main = document.querySelector('main');
const dock = document.querySelector('#dock');
const groups = [
  [1, 3, 'Foundations of health'], [4, 10, 'Learning and behaviour change'],
  [11, 12, 'Prevention and planning'], [13, 16, 'Stress, context and health'],
  [17, 20, 'Interventions in practice'], [21, 24, 'The four assigned papers']
];
const byId = new Map(COURSE.map(l => [l.id, l]));
const all = new Map();
const bank = [];
for (const lesson of COURSE) {
  lesson.questions.forEach((q, i) => {
    q.id = lesson.id + '.' + i;
    q.lesson = lesson.id;
    all.set(q.id, q);
    bank.push(q);
  });
}
const esc = s => String(s).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function read(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; } }
const legacy = read('hb-final-v1');
const state = Object.assign({lesson: 1, steps: {}, mastered: {}, missed: {}, checks: {}, theme: 'light', quiz: null}, read('bh-course-2'));
if (!state.migrated) {
  state.lesson = Math.min(24, Math.max(1, Number(legacy.lesson || 0) + 1));
  for (const [key, value] of Object.entries(legacy.done || {})) if (value) state.mastered[Number(key) + 1] = true;
  for (const [key, value] of Object.entries(legacy.miss || {})) if (value) state.missed['old.' + key] = true;
  state.migrated = true;
}
function shuffle(items) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
for (const key of new Set([...Object.keys(state.missed), ...(state.quiz?.ids || [])])) {
  if (!key.startsWith('old.')) continue;
  const [i,j,k] = key.slice(4).split('-').map(Number);
  const l = COURSE[i], term = l?.glossary[j];
  if (!term) continue;
  const pool = [...l.glossary, ...COURSE.flatMap(x => x.glossary)].map(x => x[0]);
  all.set(key, {id:key, lesson:l.id, type:k?'Application':'Recall', q:(k?'Which term fits this example? ':'Which term fits this description? ')+term[k?2:1],options:[term[0], ...[...new Set(pool)].filter(x=>x!==term[0]).slice(0,3)],why:term[1]+' '+term[2]});
}
let screen='home', selected=null, filter='', storageError=false;
function save() { try { localStorage.setItem('bh-course-2',JSON.stringify(state)); } catch { storageError=true; } }
function theme() { document.documentElement.classList.toggle('dark',state.theme==='dark');document.querySelector('#theme').setAttribute('aria-label','Switch to '+(state.theme==='dark'?'light':'dark')+' theme'); }
function button(text, action, primary=false, disabled=false) { return '<button data-act="'+action+'" class="'+(primary?'primary':'')+'" '+(disabled?'disabled':'')+'>'+esc(text)+'</button>'; }
function page(name, html, controls='', top=true) {
  screen=name; main.innerHTML=html;
  dock.hidden=!controls; dock.innerHTML=controls?'<div class="dock-inner">'+controls+'</div>':'';
  document.querySelector('#miss-count').textContent=Object.keys(state.missed).filter(id=>all.has(id)).length || '';
  document.querySelectorAll('nav [data-go]').forEach(b=>b.setAttribute('aria-current', String(b.dataset.go===name)));
  if(top){main.focus({preventScroll:true});window.scrollTo(0,0);}
  if(storageError) main.insertAdjacentHTML('afterbegin','<p role="status">Your browser could not save progress on this device.</p>');
}
const para=(label, text)=>'<div class="example"><b class="label">'+esc(label)+'</b><p>'+esc(text)+'</p></div>';
function flow(l) {
  if(l.id===5)return '<figure class="case-map"><figcaption>Map the consequence in two steps</figcaption><table><thead><tr><th>Future behaviour</th><th>Something added</th><th>Something removed</th></tr></thead><tbody><tr><th>Increases ↑</th><td>Positive reinforcement</td><td>Negative reinforcement</td></tr><tr><th>Decreases ↓</th><td>Positive punishment</td><td>Negative punishment</td></tr></tbody></table></figure>';
  if(l.id===8)return '<figure class="case-map"><figcaption>Reciprocal determinism</figcaption><div class="choices"><b>Person ↔ Behaviour</b><span>·</span><b>Behaviour ↔ Environment</b><span>·</span><b>Environment ↔ Person</b></div><p>Confidence influences practice. Practice changes the setting and feeds back into confidence.</p></figure>';
  return '<ol class="flow" aria-label="Concept map">'+l.diagram.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>'; }
function table(l) { return '<table><thead><tr>'+l.table.headers.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+l.table.rows.map(row=>'<tr><th scope="row">'+esc(row[0])+'</th><td>'+esc(row[1])+'</td></tr>').join('')+'</tbody></table>'; }
function glossary(l) { return l.glossary.map(([term,def,eg])=>'<div class="term"><strong>'+esc(term)+'</strong><p>'+esc(def)+'</p><small>'+esc(eg)+'</small></div>').join(''); }
function source(l) {
  const content=esc(l.source).replace(/https?:\/\/[^\s<&]+/g, match=>'<a href="'+match+'" target="_blank" rel="noopener noreferrer">'+match+'</a>');
  return '<p class="source"><b>Reading</b> · '+content+'</p>';
}
function lessonList() {
  const term=filter.toLowerCase().trim();
  const sections=groups.map(([a,b,name])=>{
    const lessons=COURSE.filter(l=>l.id>=a && l.id<=b && (l.title+' '+name+' '+l.glossary.map(x=>x[0]).join(' ')).toLowerCase().includes(term));
    return lessons.length?'<section class="group"><h2>'+esc(name)+'</h2><div class="lessonlist">'+lessons.map(l=>'<button class="lessonlink" data-lesson="'+l.id+'"><span class="num">'+String(l.id).padStart(2,'0')+'</span>'+esc(l.title)+'<span class="arrow">'+(state.mastered[l.id]?'✓<span class="sr"> mastered</span>':'→')+'</span></button>').join('')+'</div></section>':'';
  }).join('');
  document.querySelector('#lessons').innerHTML=sections||'<p>No lessons match this search.</p>';
}
function home() {
  const l=byId.get(state.lesson)||COURSE[0], count=Object.keys(state.mastered).length, pending=state.quiz && !state.quiz.finished;
  const controls=pending?button('Resume '+state.quiz.name,'resumeQuiz',true)+' '+button('Open lesson','openLesson'):button(state.steps[l.id]!==undefined?'Resume lesson':'Open lesson','openLesson',true);
  page('home','<section class="hero"><div><p class="kicker">Final exam study guide</p><h1>Behavioural health</h1><p class="lead">24 lessons and 500 practice questions connecting behavioural science to dental care.</p><label for="overall">'+count+' of 24 lessons mastered</label><progress id="overall" max="24" value="'+count+'"></progress></div><div class="resume-card"><p class="kicker">'+(pending?'Assessment in progress':'Lesson '+String(l.id).padStart(2,'0'))+'</p><h2>'+esc(pending?state.quiz.name:l.title)+'</h2>'+controls+'</div></section><div class="tools"><label>Find a lesson <input id="search" type="search" placeholder="Topic or concept" value="'+esc(filter)+'"></label>'+button('Question bank','bank')+'</div><div id="lessons"></div>');
  lessonList();
}
function readLesson(id, step, top=true) {
  const l=byId.get(id); state.lesson=id;
  step=step??state.steps[id]??0;state.steps[id]=step;save();
  const heading='<div class="reading"><p class="kicker">Lesson '+id+' of 24 · '+esc(groups.find(([a,b])=>id>=a&&id<=b)[2])+'</p><h1>'+esc(l.title)+'</h1>';
  if(step===3){
    const ids=assessmentIds(l);
    page('lesson',heading+'<p class="lead">Topic assessment</p><div class="panel"><h2>Apply what you learned</h2><p>'+ids.length+' questions · Recall and application · 80% earns mastery</p>'+para('Exam distinction',l.trap)+'</div><details><summary>Review the study guide</summary>'+l.sections.map(s=>'<h3>'+esc(s.title)+'</h3><p>'+esc(s.body)+'</p>'+para('Dental example',s.example)).join('')+flow(l)+table(l)+glossary(l)+'</details>'+source(l)+'</div>',button('Back','backStep')+button('Start assessment','assessment',true),top);return;
  }
  const s=l.sections[step], q=l.questions[l.checks[step]], record=state.checks[q.id];
  if(!record) state.checks[q.id]={order:shuffle([0,1,2,3]),picked:null,locked:false};
  const rec=state.checks[q.id];save();
  const aid=step===0?flow(l):step===1?table(l):para('Exam distinction',l.trap);
  const body=heading+(step===0?'<p class="lead">'+esc(l.intro)+'</p>':'')+'<article class="panel"><p class="kicker">Section '+(step+1)+' of 3</p><h2>'+esc(s.title)+'</h2><p>'+esc(s.body)+'</p>'+para('At the dental visit',s.example)+'</article>'+aid+'<article class="panel"><p class="kicker">Knowledge check · '+esc(q.type)+'</p>'+questionBlock(q,rec)+'</article><details><summary>Key terms and examples</summary>'+glossary(l)+'</details>'+source(l)+'</div>';
  page('lesson',body,button(step?'Back':'Lessons',step?'backStep':'home')+'<small>Section '+(step+1)+' / 3</small>'+(rec.locked?button(step===2?'Topic assessment':'Next section','nextStep',true):button('Check answer','checkInline',true,rec.picked===null)),top);
}
function questionBlock(q,r) {
  return '<h2 class="stem">'+esc(q.q)+'</h2><div>'+r.order.map((idx,pos)=>{
    const correct=r.locked&&idx===0,wrong=r.locked&&idx===r.picked&&idx!==0;
    return '<button class="option '+(correct?'right':wrong?'wrong':'')+'" data-pick="'+idx+'" aria-pressed="'+(r.picked===idx)+'" '+(r.locked?'disabled':'')+'><span class="letter">'+String.fromCharCode(65+pos)+'</span><span>'+esc(q.options[idx])+(correct?' <strong>✓ Correct answer</strong>':wrong?' <strong>✕ Your answer</strong>':'')+'</span></button>';
  }).join('')+'</div>'+(r.locked?'<div class="feedback" role="status"><strong>'+(r.picked===0?'Correct':'Review this one')+'</strong><p>'+esc(q.why)+'</p></div>':'');
}
function assessmentIds(l) { return l.questions.filter((q,i)=>!l.checks.includes(i)).map(q=>q.id); }
function drawMock(){
  const chosen=COURSE.flatMap(l=>['Recall','Application'].map(type=>shuffle(l.questions.filter(q=>q.type===type))[0]));
  const rest=bank.filter(q=>!chosen.includes(q));
  chosen.push(...['Recall','Application'].map(t=>shuffle(rest.filter(q=>q.type===t))[0]));
  return shuffle(chosen.map(q=>q.id));
}
function setup(mode) {
  if(mode==='missed'){
    const ids=Object.keys(state.missed).filter(k=>all.has(k));
    page(mode,'<div class="reading"><p class="kicker">Review</p><h1>Missed questions</h1><p class="lead">'+(ids.length?ids.length+' to revisit. A correct answer removes the question from this list.':'Your list is clear. Questions you miss during study appear here.')+'</p>'+ (ids.length?button('Review '+ids.length+' questions','startMissed',true):button('Browse lessons','home',true))+'</div>');return;
  }
  if(mode==='bank'){
    page(mode,'<div class="reading"><p class="kicker">Practice</p><h1>Question bank</h1><p class="lead">Work in lesson order, with feedback after every answer.</p><div class="panel"><label class="label" for="topic">Lesson</label><select id="topic"><option value="0">All 24 lessons</option>'+COURSE.map(l=>'<option value="'+l.id+'">'+l.id+'. '+esc(l.title)+'</option>').join('')+'</select><p></p><label class="label" for="type">Question type</label><select id="type"><option>Both</option><option>Recall</option><option>Application</option></select></div>'+button('Start practice','practice',true)+'</div>');return;
  }
  page('mock','<div class="reading"><p class="kicker">Final exam practice</p><h1>Mock exam</h1><p class="lead">50 randomly selected questions cover all 24 lessons, including the four assigned papers.</p><div class="panel"><h2>25 recall · 25 application</h2><p>Check each answer for an explanation. Your score and place save as you go.</p><label><input type="checkbox" id="timed"> Use a 60-minute timer</label></div>'+button('Start mock exam','startMock',true)+'</div>');
}
function startQuiz(ids,kind,name,timed=false) {
  if(!ids.length)return;
  state.quiz={ids,kind,name,lesson:state.lesson,position:0,score:0,answers:{},finished:false,deadline:timed?Date.now()+3600000:null};
  save();renderQuiz();
}
function recordResult(q,r) {
  if(r.picked===0)delete state.missed[q.id];else state.missed[q.id]=true;
}
function quizRec() {
  const z=state.quiz,q=all.get(z.ids[z.position]);
  if(!z.answers[q.id])z.answers[q.id]={order:shuffle([0,1,2,3]),picked:null,locked:false};
  return [q,z.answers[q.id]];
}
function finishQuiz() {
  const z=state.quiz;z.finished=true;
  if(z.kind==='topic'&&z.score/z.ids.length>=.8)state.mastered[z.lesson]=true;
  save();
}
function renderQuiz(top=true) {
  const z=state.quiz;if(!z)return home();
  if(!z.finished&&z.deadline&&Date.now()>=z.deadline){z.expired=true;finishQuiz();}
  if(z.finished){
    const pct=Math.round(z.score/z.ids.length*100);
    let details=z.kind==='topic'?(z.score/z.ids.length>=.8?'Mastery achieved.':'You can revisit this lesson or continue to the next one.'):'';
    if(z.expired) details='Time expired. Unanswered questions count toward the total. '+details;
    page('result','<div class="reading"><p class="kicker">'+esc(z.name)+'</p><h1>Assessment complete</h1><div class="panel"><h2>'+z.score+' / '+z.ids.length+' · '+pct+'%</h2><p>'+esc(details)+'</p></div><div class="row">'+button('Retry assessment','retry')+button('Review missed','missed')+'</div></div>',button('Lessons','home')+(z.kind==='topic'&&z.lesson<24?button('Next lesson','nextLesson',true):''));return;
  }
  const [q,r]=quizRec();save();
  page('quiz','<div class="reading"><p class="kicker">'+esc(z.name)+' · '+esc(q.type)+'</p><div class="tools"><strong>Question '+(z.position+1)+' of '+z.ids.length+'</strong><span>Score '+z.score+(z.deadline?' · <b id="clock"></b>':'')+'</span></div><progress value="'+z.position+'" max="'+z.ids.length+'"></progress><article class="panel">'+questionBlock(q,r)+'</article><p class="source">'+esc(byId.get(q.lesson).title)+'</p></div>',button('Save & exit','home')+(r.locked?button(z.position+1===z.ids.length?'See results':'Next question','nextQ',true):button('Check answer','checkQuiz',true,r.picked===null)),top);
  clock();
}
function clock() {
  const el=document.querySelector('#clock');if(!el)return;
  const s=Math.max(0,Math.ceil((state.quiz.deadline-Date.now())/1000));
  if(!s){renderQuiz();return;}el.textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
}
function guide() {
  page('guide','<div class="guide"><p class="kicker">Printable study guide</p><h1>Behavioural health</h1><p>24 lessons · Definitions, dental examples and exam distinctions</p>'+button('Print or save PDF','print',true)+COURSE.map(l=>'<article class="guide-lesson"><p class="kicker">Lesson '+l.id+'</p><h2>'+esc(l.title)+'</h2><p>'+esc(l.intro)+'</p>'+l.sections.map(s=>'<section><h3>'+esc(s.title)+'</h3><p>'+esc(s.body)+'</p>'+para('Dental example',s.example)+'</section>').join('')+flow(l)+table(l)+para('Exam distinction',l.trap)+'<h3>Key terms</h3>'+glossary(l)+source(l)+'</article>').join('')+'</div>');
}
function inlineRec() {
  const l=byId.get(state.lesson),q=l.questions[l.checks[state.steps[l.id]]];
  return [q,state.checks[q.id]];
}
function act(action) {
  const l=byId.get(state.lesson),step=state.steps[l.id]||0,z=state.quiz;
  switch(action) {
    case 'home':home();break;
    case 'openLesson':readLesson(l.id);break;
    case 'mock':case 'bank':case 'missed':setup(action);break;
    case 'guide':guide();break;
    case 'print':window.print();break;
    case 'backStep':readLesson(l.id,Math.max(0,step-1));break;
    case 'nextStep':readLesson(l.id,Math.min(3,step+1));break;
    case 'nextLesson':readLesson(z.lesson+1);break;
    case 'resumeQuiz':renderQuiz();break;
    case 'retry':startQuiz(z.kind==='mock'?drawMock():z.ids,z.kind,z.name,Boolean(z.deadline));break;
    case 'assessment':startQuiz(assessmentIds(l),'topic',l.title);break;
    case 'practice':{
      const id=Number(document.querySelector('#topic').value),type=document.querySelector('#type').value;
      startQuiz(bank.filter(q=>(!id||q.lesson===id)&&(type==='Both'||q.type===type)).map(q=>q.id),'practice',type==='Both'?'Mixed practice':type+' practice');break;
    }
    case 'startMissed':startQuiz(Object.keys(state.missed).filter(id=>all.has(id)),'missed','Missed questions');break;
    case 'startMock':startQuiz(drawMock(),'mock','Mock exam',document.querySelector('#timed').checked);break;
    case 'checkInline':case 'checkQuiz':{
      const inline=action==='checkInline',[q,r]=inline?inlineRec():quizRec();if(r.locked||r.picked===null)return;
      r.locked=true;recordResult(q,r);if(!inline&&r.picked===0)z.score++;
      save();if(inline)readLesson(l.id,step,false);else renderQuiz(false);
      document.querySelector('.feedback')?.scrollIntoView({block:'nearest'});break;
    }
    case 'nextQ':if(!quizRec()[1].locked)return;if(z.position+1===z.ids.length)finishQuiz();else z.position++;save();renderQuiz();break;
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return;
  if(b.id==='theme'){state.theme=state.theme==='dark'?'light':'dark';theme();save();return;}
  if(b.dataset.lesson){readLesson(Number(b.dataset.lesson));return;}
  if(b.dataset.pick!==undefined){
    const [,r]=screen==='lesson'?inlineRec():quizRec();if(r.locked)return;
    r.picked=Number(b.dataset.pick);save();
    document.querySelectorAll('[data-pick]').forEach(opt=>opt.setAttribute('aria-pressed',String(opt===b)));
    dock.querySelector('.primary').disabled=false;return;
  }
  act(b.dataset.go||b.dataset.act);
});
document.addEventListener('input',e=>{if(e.target.id==='search'){filter=e.target.value;lessonList();}});
theme();save();home();setInterval(clock,1000);
