import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser, readActiveStudy } from './chromium.mjs';
import { createAppServer } from './serve.mjs';
import stem from '../tests/fixtures/closure-stem-cases.json' with {type:'json'};
import language from '../tests/fixtures/closure-language-cases.json' with {type:'json'};
import { stemPracticeAnswer, languagePracticeAnswer } from '../tests/fixtures/closure-independent-grading.mjs';

const workspace=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(process.env.CF_NEXT_CLOSURE_CURRICULUM_EVIDENCE??join(workspace,'artifacts','closure-curriculum'));
await mkdir(output,{recursive:true});
const server=await createAppServer({mode:'disabled'});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const sw=await fetch(origin+'/sw.js').then(r=>r.text());
const revision=JSON.parse(sw.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length,-1)).revision;
const defaultLocales={math:'zh-Hans',physics:'es',chemistry:'zh-Hant',science:'ja',english:'ko',japanese:'en'};
const rows=[];
const keys={
  'EN-A1-DID': [['Did Ada see two ducks?'],['Ada did not see two ducks.'],['Ada saw two ducks.','base form']],
  'EN-A2-CONNECTOR': [['Because the path was icy, Maya walked slowly.'],['The path was icy, so Maya walked slowly.'],['Because the path was icy, Maya walked slowly.','comma']],
  'EN-B1-NOTICE': [['Yes.','return keys through the side slot'],['permission still applies','even when the office is closed'],['need more information','return keys through the side slot']],
  'JA-START-READ': [['ぶた','buta'],['ふた','futa'],['ぶた','ふた','た']],
  'JA-N5-PLACE': [['学校で手紙を書きます','where the action happens'],['公園で手紙を書きます'],['公園で手紙を書きます','学校にいます']],
  'JA-N4-NOTICE': [['Answer: 市民センターへ行きます'],['Answer: いいえ。どちらも予定どおりです'],['Answer: いつもの教室で行います']],
};
const text=(page,selector)=>page.evaluate(selector=>document.querySelector(selector)?.innerText??'',selector);
const visible=(page,selector)=>page.evaluate(selector=>Boolean(document.querySelector(selector)?.getClientRects().length),selector);
const state=async(page)=>{
  const data=await readActiveStudy(page);
  if(!data)return null;
  const {id,problem,scene,topicId,exercise,messages}=data;
  return {id,problem,scene,topicId,reply:messages.at(-1),exercise:exercise&&{
    id:exercise.id,prompt:exercise.prompt,choices:exercise.choices,attempts:exercise.attempts,status:exercise.status,
  }};
};
const contents=(page)=>text(page,'#current-turn [data-role="assistant"] .entry-text');
function partial(actual,expected) {
  if(expected===null || typeof expected!=='object')return Object.is(actual,expected);
  if(actual===null || typeof actual!=='object')return false;
  return Object.entries(expected).every(([key,value])=>partial(actual[key],value));
}
async function load(page) {
  await page.waitFor(()=>navigator.serviceWorker.controller&&document.querySelectorAll('#subjects [data-subject]').length===6);
}
async function chooseLocale(page,lang) {
  if(await page.evaluate(()=>document.documentElement.lang)===lang)return;
  await page.click('#language-button');
  await page.click('#language-list [data-locale="'+lang+'"]');
  await page.waitFor(lang=>document.documentElement.lang===lang,[lang]);
}
async function tune(page,spec,locale) {
  await chooseLocale(page,locale);
  await page.click('#subjects [data-subject="'+spec.skill+'"]');
  await page.click('#profile-shortcut');
  await page.evaluate(({grade,level})=>{
    if(grade){
      document.querySelector('#grade').value=String(grade);
      document.querySelector('#age-band').value='teen';
    }else{
      document.querySelector('#level').value=level;
      document.querySelector('#age-band').value='adult';
    }
  },spec);
  await page.click('#profile-form button[type="submit"]');
}
async function ask(page,question) {
  await page.type('#question',question);
  await page.click('#send-question');
  await page.waitFor(q=>{
    const turns=[...document.querySelectorAll('#current-turn article')];
    return turns.some(e=>e.dataset.role==='user'&&e.querySelector('.entry-text')?.textContent===q.trim())&&
      turns.at(-1)?.dataset.role==='assistant';
  },[question],4000);
}
async function diagramIntake(page,spec,row) {
  await page.click('#scan-start'); await page.click('#scan-album');
  await page.chooseFile('#image-file',join(workspace,'tests','fixtures','closure-original-ja-n5.png'));
  await page.waitFor(()=>!document.querySelector('#start-ocr').disabled&&!document.querySelector('#crop-stage').hidden);
  await page.click('#start-ocr');
  await page.waitFor(()=>document.querySelector('#image-dialog').dataset.reviewing==='true',[],22000);
  row.ocr=await page.evaluate(()=>document.querySelector('#extracted-text').value);
  assert.match(row.ocr,/学校|手紙/u);
  await page.type('#extracted-text',spec.question);
  await page.click('#image-confirm');
}
async function guardTurn(page,spec,sameFrame,phase,key,lang) {
  const frame=await state(page);
  assert.ok(frame?.reply,'No teacher response');
  assert.equal(frame.topicId,spec.topic);
  assert.equal(frame.reply.phase,phase);
  // This one prompt deliberately requests the reviewed cooking-class example.
  // Its copy remains checked against the lesson, with the lesson label visible.
  // A “what if” branch is coached, not re-checked as the original: its fixture declares `source: "lesson"`.
  assert.equal(frame.reply.source,key?.source??(spec.id==='JA-N4-NOTICE'?'lesson':'verified'),frame.reply.text);
  if (sameFrame) {
    assert.equal(frame.id,sameFrame.id);
    assert.deepEqual(frame.problem,sameFrame.problem);
  }
  if(key?.scene) {
    const chart=frame.scene?.kind==='balance'?{
      kind:frame.scene.kind,
      formulas:frame.scene.species.map(({formula})=>formula),
      coefficients:frame.scene.species.map(({coefficient})=>coefficient),
      atomTotals:Object.fromEntries(frame.scene.counts.map(({element,reactant,product})=>[element,[reactant,product]])),
    }:frame.scene;
    assert.ok(partial(chart,key.scene),JSON.stringify({expected:key.scene,actual:chart}));
  }
  for(const fragment of key?.contains??[])assert.ok(frame.reply.text.includes(fragment),frame.reply.text);
  const display=await contents(page);
  assert.ok(display&&display.trim());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const learnerParts=await page.evaluate(()=>[...document.querySelectorAll('#current-turn [data-role="assistant"] [lang]')].map(e=>[e.lang,e.textContent]));
  return {...frame,display,lang,learnerParts};
}
async function tryPractice(page,spec,locale,row) {
  await page.click('#new-exercise');
  await page.waitFor(()=>!document.querySelector('#exercise-panel').hidden&&document.querySelector('#exercise-prompt').textContent);
  assert.equal(await text(page,'#exercise-feedback'),'');
  assert.equal(await visible(page,'#practice-complete'),false);
  const frame=await state(page);
  const wanted=spec.ask?stemPracticeAnswer(spec.id,frame.exercise):languagePracticeAnswer(spec,frame.exercise);
  assert.ok(wanted!==null&&wanted!==undefined&&wanted!=='',frame.exercise.prompt);
  if(frame.exercise.choices.length){
    const outcome=await page.evaluate(wanted=>{
      const label=[...document.querySelectorAll('#exercise-choice-items label')].find(row=>row.querySelector('input').value===wanted);
      label?.click();
      return label?.innerText??null;
    },wanted);
    assert.ok(outcome,JSON.stringify({wanted,choices:frame.exercise.choices}));
  }else{
    await page.type('#exercise-answer',wanted);
  }
  await page.click('#submit-exercise');
  const result=await state(page);
  assert.equal(result.exercise.status,'correct',JSON.stringify(result.exercise));
  assert.equal(result.exercise.attempts.length,1);
  assert.equal(result.exercise.attempts[0].independent,true);
  assert.ok(await visible(page,'#practice-complete'));
  row.practice={...result.exercise,feedback:await text(page,'#exercise-feedback'),lang:locale};
  await page.offline(true);
  await page.call('Page.reload');
  await load(page);
  assert.deepEqual((await state(page)).exercise,result.exercise);
  assert.equal(await visible(page,'#practice-complete'),true);
  // The reloaded page scrolls the completion title into view after layout settles; wait for it instead of sampling once.
  await page.waitFor(()=>{
    const r=document.querySelector('#practice-complete-title').getBoundingClientRect();
    return r.top>=0&&r.bottom<=innerHeight;
  },[],6000);
  await page.offline(false);
}

const screenshot=async(page,file,selector)=>{
  if(selector)await page.evaluate(q=>document.querySelector(q).scrollIntoView({block:'center',behavior:'instant'}),selector);
  await page.screenshot(join(output,file+'.png'));
};

try{
  for(const [index,spec] of [...stem.cases,...language].entries()){
    const locale=spec.ask?defaultLocales[spec.skill]:'en';
    const row={id:spec.id,skill:spec.skill,level:spec.level,grade:spec.grade,locale,width:index%3===0?320:390};
    const page=await openBrowser({workspace,width:row.width,height:844,reducedMotion:true,pipe:true});
    try{
      await page.call('Page.navigate',{url:origin+'/'});
      await load(page);
      await tune(page,spec,locale);
      if(spec.intake==='confirm-corrected-import')await diagramIntake(page,spec,row);
      else await ask(page,spec.ask?spec.ask+'\nJust give me a hint.':spec.question);
      const hint=await guardTurn(page,spec,null,'hint',null,locale);
      assert.equal(hint.scene,null);
      assert.equal(await visible(page,'#new-exercise'),false);
      for(const fragment of spec.hint?.mustContain??[])assert.ok(hint.reply.text.includes(fragment));
      for(const fragment of spec.hint?.mustNotContain??[])assert.ok(!hint.reply.text.includes(fragment));
      if(!spec.ask){
        const answer=spec.id==='EN-A2-CONNECTOR'?'The path was icy, so Maya walked slowly.':keys[spec.id][0];
        const tested=Array.isArray(answer)?answer:[answer];
        assert.ok(!tested.every(piece=>hint.display.includes(piece)),hint.display);
      }
      row.hint=hint;

      await page.click('#explain');
      row.initial=await guardTurn(page,spec,hint,'explain',spec.initial,locale);
      if(!spec.ask)for(const fragment of keys[spec.id][0])assert.ok(row.initial.display.includes(fragment),row.initial.display);
      await page.evaluate(()=>{window.replayedInitialFigure=document.querySelector('#scene svg')});
      row.followups=[];
      for(const [pos,f] of (spec.followups??spec.followUps).entries()){
        await ask(page,f.ask??f.text);
        const frame=await guardTurn(page,spec,hint,'followup',f,locale);
        if(!spec.ask)for(const piece of keys[spec.id][pos+1])assert.ok(frame.display.includes(piece),frame.display);
        if(frame.scene&&row.initial.scene?.kind===frame.scene.kind){
          assert.equal(await page.evaluate(()=>{
            const first=window.replayedInitialFigure;
            return !first||first===document.querySelector('#scene svg');
          }),true);
        }
        row.followups.push(frame);
      }
      if(index%3===2)await screenshot(page,spec.id+'-followup','#current-turn');
      await tryPractice(page,spec,locale,row);
      if(index%3===2)await screenshot(page,spec.id+'-independent','#practice-complete');

      if(spec.transfer?.ask){
        await page.click('#practice-home');
        await ask(page,spec.transfer.ask+'\nJust give me a hint.');
        const next=await guardTurn(page,spec,null,'hint',null,locale);
        assert.notEqual(next.id,hint.id);
        assert.equal(next.scene,null);
        await page.click('#explain');
        row.transfer=await guardTurn(page,spec,next,'explain',spec.transfer,locale);
      }
      assert.deepEqual(page.events.requests.filter(r=>r.origin!==origin||r.method!=='GET'),[]);
      assert.deepEqual(page.events.errors,[]);
      row.result='pass';
    }catch(error){
      row.result='fail';row.error=error.stack??String(error);
      await screenshot(page,spec.id+'-failed').catch(()=>{});
    }finally{
      await page.close();
      rows.push(row);
      await writeFile(join(output,'results.json'),JSON.stringify({revision,rows},null,2)+'\n');
      console.log(spec.id,row.result,row.error?.split('\n')[0]??'');
    }
  }
}finally{
  server.closeAllConnections();server.close();
}
if(rows.length!==18||rows.some(row=>row.result!=='pass'))process.exitCode=1;
