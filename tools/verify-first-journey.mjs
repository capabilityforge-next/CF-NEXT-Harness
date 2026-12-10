import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openBrowser } from './chromium.mjs';
import { createAppServer } from './serve.mjs';

const workspace=fileURLToPath(new URL('../',import.meta.url));
const evidence=resolve(process.env.CF_NEXT_JOURNEY_EVIDENCE??join(workspace,'artifacts','first-journey'));
const fixtures=join(workspace,'tests','fixtures');
await mkdir(evidence,{recursive:true});
const server=await createAppServer({mode:'disabled'});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const origin='http://127.0.0.1:'+server.address().port;
const worker=await fetch(origin+'/sw.js').then((r)=>r.text());
const revision=JSON.parse(worker.split('\n')[0].slice('self.CF_NEXT_SHELL = '.length,-1)).revision;
const cases=[];
let browser;
const shown=(page,q)=>page.evaluate(q=>Boolean(document.querySelector(q)?.getClientRects().length),q);
const read=(page,q)=>page.evaluate(q=>document.querySelector(q)?.innerText??'',q);
const assistant='#current-turn [data-role="assistant"] .entry-text';
const reply=page=>read(page,assistant);
const valid=(page)=>page.waitFor(()=>!!navigator.serviceWorker.controller&&document.querySelectorAll('#subjects button').length===6);
const atShelf=(page)=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
async function screenshot(page,name,anchor) {
  if(anchor)await page.evaluate(q=>document.querySelector(q).scrollIntoView({block:'center',behavior:'instant'}),anchor);
  await page.screenshot(join(evidence,name+'.png'));
}
async function go(page,text) {
  await page.type('#question',text);
  await page.click('#send-question');
}
async function scan(page,fixture) {
  await page.click('#scan-start');
  await page.click('#scan-album');
  await page.chooseFile('#image-file',join(fixtures,fixture));
  await page.waitFor(()=>document.querySelector('#image-preview').naturalWidth&&
    !document.querySelector('#crop-stage').hidden&&!document.querySelector('#worksheet-find').disabled);
}
async function readCrop(page) {
  const freshRegion=await page.evaluate(()=>{
    const confirmation=document.querySelector('#worksheet-verify-region');
    return confirmation.getClientRects().length&&!confirmation.checked;
  });
  if(freshRegion)await page.click('#worksheet-verify-region');
  await page.click('#start-ocr');
  await page.waitFor(()=>document.querySelector('#image-dialog').dataset.reviewing==='true',[],22000);
  return page.evaluate(()=>document.querySelector('#extracted-text').value);
}
async function narrow(page,condition='body') {
  assert.ok(await atShelf(page));
  assert.ok(await page.evaluate(q=>{
    const target=document.querySelector(q);
    return target.scrollWidth<=target.clientWidth+1;
  },condition));
}
async function run(id,width,operation) {
  const row={id,width,evidence:[]};
  const page=await openBrowser({workspace,width,height:844,reducedMotion:true,pipe:true});
  const capture=async(name,anchor)=>{
    await screenshot(page,name,anchor);
    row.evidence.push(name+'.png');
  };
  try {
    browser??=(await page.browserCall('Browser.getVersion')).product;
    await page.call('Page.navigate',{url:origin+'/'});
    await valid(page);
    await operation(page,row,capture);
    assert.deepEqual(page.events.errors,[]);
    assert.deepEqual(page.events.requests.filter(r=>r.origin!==origin||r.method!=='GET'),[]);
    row.result='pass';
  } catch(error){
    row.result='fail'; row.error=error.stack??String(error);
    await capture(id+'-failed').catch(()=>{});
  } finally{
    await page.close();
    cases.push(row);
    await writeFile(join(evidence,'results.json'),JSON.stringify({revision,browser,cases},null,2)+'\n');
    console.log(id,row.result,row.error?.split('\n')[0]??'');
  }
}

try{
  await run('320-original-to-offline-practice',320,async(page,row,cap)=>{
    assert.equal(await read(page,'#home-heading'),'Start learning');
    assert.equal(await shown(page,'#continue-start'),false);
    assert.equal(await shown(page,'#profile-shortcut'),true);
    await narrow(page);
    await cap('01-start-320');
    await scan(page,'geometry/manual-q78-page.png');
    await page.type('#worksheet-number','78');
    await page.waitFor(()=>!document.querySelector('#worksheet-find').disabled);
    await page.click('#worksheet-find');
    await page.waitFor(()=>!document.querySelector('#worksheet-find').disabled);
    assert.match(await read(page,'#worksheet-candidates [aria-pressed="true"]'),/78/u);
    await cap('02-select-one-question-320','#crop-visual');
    assert.equal(await page.evaluate(()=>document.querySelector('#start-ocr').disabled),true);
    await page.click('#worksheet-verify-region');
    row.afterSelecting=await page.evaluate(()=>{
      const bounds=id=>document.getElementById(id).getBoundingClientRect();
      return { confirmationEnd: Math.round(bounds('worksheet-verification').bottom),
        readStart: Math.round(bounds('start-ocr').top), retakeStart: Math.round(bounds('worksheet-retake').top),
        readPriority: document.getElementById('start-ocr').classList.contains('primary') };
    });
    assert.ok(row.afterSelecting.readPriority && row.afterSelecting.readStart < row.afterSelecting.retakeStart);
    assert.ok(row.afterSelecting.readStart - row.afterSelecting.confirmationEnd < 175);
    await cap('02b-read-next-320','#ocr-actions');
    row.ocr=await readCrop(page);
    assert.match(row.ocr,/Find the length VX/u);
    assert.equal(await shown(page,'#image-confirm'),false);
    await narrow(page,'#image-dialog');
    const metrics=await page.evaluate(()=>{
      const view=document.querySelector('#worksheet-selected-canvas').getBoundingClientRect();
      const mark=document.querySelector('#triangle-student-open').getBoundingClientRect();
      return {sourceBottom:Math.round(view.bottom),actionBottom:Math.round(mark.bottom),screen:innerHeight};
    });
    assert.ok(metrics.sourceBottom>0&&metrics.actionBottom<=metrics.screen, JSON.stringify(metrics));
    row.reviewFirstView=metrics;
    await cap('03-original-and-review-action-320');
    await page.click('#triangle-student-open');
    const target='[data-triangle-option="0"]';
    await page.evaluate(q=>document.querySelector(q).focus(),target);
    for (const type of ['rawKeyDown','keyUp']) await page.call('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:49});
    await page.waitFor(()=>document.querySelector('[data-triangle-option="0"]').getAttribute('aria-pressed')==='true');
    await page.type('#extracted-text','Q78. Find the length VX.\nVW = 20 cm.');
    for(const [name,value] of [['label-one','V'],['label-right','W'],['label-two','X'],['leg-one','20 cm'],['leg-two','21 cm']]){
      await page.type('#triangle-student-'+name,value);
    }
    await page.evaluate(()=>{
      const side=document.querySelector('#triangle-student-target');
      side.value='VX'; side.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await narrow(page,'#image-dialog');
    await cap('04-checked-fields-320','#triangle-student-readings');
    await page.click('#triangle-verify');
    await page.click('#image-confirm');
    row.hint=await reply(page);
    assert.match(row.hint,/right angle at W/u);
    assert.doesNotMatch(row.hint,/29/u);
    assert.equal(await read(page,'#explain'),'Next step');
    assert.equal(await shown(page,'#new-exercise'),false);
    await cap('05-hint-and-next-action-320',assistant);
    await page.click('#explain');
    row.answer=await reply(page);
    assert.match(row.answer,/VX = √841 = 29 cm/u);
    await page.evaluate(()=>{window.journeyTriangle=document.querySelector('#scene svg.ed-triangle')});
    await go(page,'Change WX to 15 cm. How long is VX now?');
    row.follow=await reply(page);
    assert.match(row.follow,/WX changes from 21 cm to 15 cm/u);
    assert.match(row.follow,/VX = √625 = 25 cm/u);
    assert.doesNotMatch(row.follow,/Still open/u);
    assert.equal(await page.evaluate(()=>document.querySelector('#scene svg.ed-triangle')===window.journeyTriangle),true);
    await page.click('#visual-steps');
    await page.click('.ed-steps__controls [data-action="next"]');
    row.change=await read(page,'.ed-steps__change');
    assert.match(row.change,/Current: WX · 15 cm[\s\S]*Target: WX · 15 cm/u);
    assert.equal(await page.evaluate(()=>document.querySelector('.ed-steps').dataset.motion),'reduced');
    await cap('06-after-change-and-target-320','#teaching-player');
    const original=await page.evaluate(()=>JSON.parse(localStorage.getItem('cfnext.harness.v1'))?.activeId);
    assert.match(original,/^[a-zA-Z0-9_-]+$/u);

    await page.click('#subjects [data-subject="science"]');
    assert.equal(await page.evaluate(()=>document.querySelector('#main').dataset.subject),'science');
    assert.equal(await shown(page,'#study'),false);
    assert.equal(await page.evaluate(()=>document.querySelector('#question').value),'');
    await go(page, 'Observations: Birch 6 out of 15, Elm 9 out of 12. Which observed rate is larger, and what if Elm’s denominator was never measured?');
    await page.click('#explain');
    row.science=await reply(page);
    assert.match(row.science,/Birch · 40% · Elm · 75%[\s\S]*Elm has no starting total/u);
    row.scienceChart=await page.evaluate(()=>[...document.querySelectorAll('#scene .ed-scene__track-value')].map(node=>node.textContent));
    assert.deepEqual(row.scienceChart,['40 %','75 %']);
    assert.doesNotMatch(row.science,/Find the length VX/u);
    await cap('06b-science-assumption-320',assistant);

    await page.click('#subjects [data-subject="math"]');
    assert.equal(await page.evaluate(()=>document.querySelector('#main').dataset.subject),'math');
    await page.click('#history-button');
    const historyEntry='#history-list button[data-session="'+original+'"]';
    assert.ok(await shown(page,historyEntry));
    assert.equal(await page.evaluate(()=>document.querySelectorAll('#history-list .history-entry').length),2);
    await page.click(historyEntry);
    assert.equal(await reply(page),row.follow);
    assert.equal(await page.evaluate(()=>document.querySelector('.ed-steps').dataset.step),'2');
    await page.click('#worksheet-reference-heading');
    await page.waitFor(()=>!document.querySelector('#worksheet-reference-canvas').hidden);
    assert.match(await read(page,'#worksheet-reference-status'),/available in this tab/u);
    await page.click('#worksheet-reference-heading');

    row.storageAtSwitch=await page.evaluate(()=>document.documentElement.dataset.studyStorage);
    await page.waitFor((id)=>{
      const committed=JSON.parse(localStorage.getItem('cfnext.harness.v1')??'null');
      const session=committed?.sessions.find(item=>item.id===id);
      return ['saved','browser'].includes(document.documentElement.dataset.studyStorage)&&session?.scene?.legs?.includes(15);
    },[original]);
    row.checkedSavedSnapshot=await page.evaluate((id)=>{
      const {storageRevision,sessions}=JSON.parse(localStorage.getItem('cfnext.harness.v1'));
      return {storageRevision,status:document.documentElement.dataset.studyStorage,
        messages:sessions.find(item=>item.id===id)?.messages.length};
    },[original]);
    await page.offline(true);
    await page.call('Page.reload');
    await valid(page);
    await page.waitFor(()=>document.querySelector('#visual-steps').getAttribute('aria-pressed')==='true');
    assert.equal(await page.evaluate(()=>document.querySelector('.ed-steps').dataset.step),'2');
    assert.equal(await reply(page),row.follow);
    await page.click('#worksheet-reference-heading');
    assert.match(await read(page,'#worksheet-reference-status'),/no longer has the photo/u);
    assert.ok(await shown(page,'#reference-reimport'));
    await cap('07-offline-checked-source-320','#worksheet-reference');
    await page.chooseFile('#reference-file',join(fixtures,'geometry/manual-q78-tilted.png'));
    // A re-imported photo opens the selection review first; closing it keeps the saved question unchanged.
    await page.waitFor(()=>document.querySelector('#image-dialog').open&&document.querySelector('#image-preview').naturalWidth>0);
    assert.equal(await shown(page,'#image-confirm'),false);
    await page.click('#image-dialog [data-close]');
    await page.waitFor(()=>!document.querySelector('#image-dialog').open);
    assert.equal(await reply(page),row.follow);
    await page.click('#worksheet-reference-heading');
    const currentGeometry=()=>page.evaluate(()=>{
      const local=JSON.parse(localStorage.getItem('cfnext.harness.v1'));
      const selected=JSON.parse(sessionStorage.getItem('cfnext.tab-selection.v1'));
      return {id:selected.activeId,scene:local.sessions.find(entry=>entry.id===selected.activeId)?.scene};
    });
    const beforeOriginalRead=await currentGeometry();
    assert.equal(beforeOriginalRead.id,original);
    assert.deepEqual([...beforeOriginalRead.scene.legs].sort((a,b)=>a-b),[15,20]);
    await go(page,'Before that edit, what did VX measure in the original photo?');
    row.originalLength=await reply(page);
    assert.match(row.originalLength,/VX = √841 = 29 cm/u);
    await page.waitFor(()=>document.documentElement.dataset.studyStorage!=='saving');
    assert.deepEqual(await currentGeometry(),beforeOriginalRead);
    await cap('07a-read-original-while-offline-320',assistant);
    await go(page,'What was the length of VX in the original photo and what is it in the current diagram?');
    row.twoOriginalCurrent=await reply(page);
    assert.match(row.twoOriginalCurrent,/Original photo.*VX = √841 = 29 cm.*Current diagram.*VX = √625 = 25 cm/su);
    assert.doesNotMatch(row.twoOriginalCurrent,/Still open/u);
    assert.deepEqual(await currentGeometry(),beforeOriginalRead);
    await cap('07b-original-and-current-while-offline-320',assistant);
    await page.click('#new-exercise');
    row.practice=await read(page,'#exercise-prompt');
    const legs=[...row.practice.matchAll(/(\d+) cm/gu)].map(m=>Number(m[1]));
    assert.equal(legs.length,2);
    assert.notDeepEqual([...legs].sort(),[15,20]);
    await page.type('#exercise-answer',String(Math.hypot(...legs)));
    await page.click('#submit-exercise');
    row.feedback=await read(page,'#exercise-feedback');
    assert.match(row.feedback,/Correct/u);
    assert.equal(await read(page,'#practice-complete-title'),'What you practiced');
    await cap('08-independent-practice-complete-320','#practice-complete');
    await page.click('#practice-home');
    assert.equal(await shown(page,'#continue-start'),true);
    await page.click('#continue-start');
    assert.ok(await shown(page,'#practice-complete'));
    assert.equal(await page.evaluate(()=>document.activeElement.id),'practice-complete-title');
    await cap('09-resumed-completion-320');
  });

  await run('390-mixed-question-recovery',390,async(page,row,cap)=>{
    await scan(page,'cfnext-mixed-linear-questions.png');
    row.scanned=await readCrop(page);
    assert.match(row.scanned,/Question one[\s\S]*Question two/iu);
    assert.equal(await shown(page,'#image-confirm'),false);
    assert.match(await read(page,'#worksheet-review-issue'),/one question/u);
    assert.equal(await shown(page,'#study'),false);
    await cap('10-mixed-crop-blocked-390','#worksheet-review-issue');
    await page.click('#review-recrop');
    await page.evaluate(()=>{
      const fields=[...document.querySelectorAll('.crop-fields input')];
      [3,48,94,38].forEach((value,i)=>{fields[i].value=String(value)});
      fields.at(-1).dispatchEvent(new Event('change',{bubbles:true}));
    });
    // Percent edits are only a draft: the new selection takes effect once it is applied.
    await page.click('#apply-crop');
    assert.equal(await shown(page,'#image-confirm'),false);
    assert.equal(await page.evaluate(()=>document.querySelector('#extracted-text').value),'');
    row.recovered=await readCrop(page);
    assert.doesNotMatch(row.recovered,/Question one/iu);
    await page.click('#image-confirm');
    await page.click('#explain');
    assert.match(await reply(page),/y=-11/u);
    await cap('11-recovered-photo-390',assistant);
  });

  await run('390-no-square-and-context',390,async(page,row,cap)=>{
    await scan(page,'geometry/manual-q78-no-square.png');
    await readCrop(page);
    assert.ok(await shown(page,'#triangle-no-square'));
    await page.click('#triangle-no-square');
    assert.equal(await shown(page,'#triangle-verify'),false);
    assert.equal(await shown(page,'#image-confirm'),false);
    assert.equal(await shown(page,'#study'),false);
    assert.ok(await shown(page,'#worksheet-expand-figure'));
    row.guidance=await read(page,'#triangle-status');
    await cap('12-no-square-recovery-390','#triangle-status');
    await page.click('#image-dialog [data-close]');
    await go(page,'For y = 4x - 3, find y when x = 3.');
    await page.click('#explain');
    await go(page,'Now find y at x=1.5.');
    row.correctedFollow=await reply(page);
    assert.match(row.correctedFollow,/y=3/u);
    await go(page,'Now find y at x=1..5.');
    row.bad=await reply(page);
    assert.doesNotMatch(row.bad,/y=3/u);
    assert.match(await read(page,'#scene .ed-scene__readout'),/x = 1.5 · y = 3/u);
    await cap('13-verified-graph-after-bad-value-390','#scene');
  });
}finally{
  server.closeAllConnections();
  server.close();
}
if(cases.some(x=>x.result!=='pass'))process.exitCode=1;
