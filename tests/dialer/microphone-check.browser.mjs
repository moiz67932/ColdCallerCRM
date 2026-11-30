// Local generated audio only. No microphone permission, provider or live call.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
const bundle=await build({stdin:{contents:`import React from 'react'; import {createRoot} from 'react-dom/client'; import {MicrophoneCheck} from './components/dialer/microphone-check';
window.mount=()=>{window.root=createRoot(document.getElementById('root'));window.root.render(<MicrophoneCheck deviceId="" onSelect={async id=>{window.selected=id}} getCallTrack={()=>window.callTrack}/>);};`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
try {
  const page=await browser.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.abort());
  await page.setContent('<div id="root"></div>');
  await page.evaluate(async()=>{
    window.context=new AudioContext();await window.context.resume();
    window.tone=window.context.createOscillator();window.out=window.context.createMediaStreamDestination();
    window.tone.connect(window.out);window.tone.start();window.callTrack=window.out.stream.getAudioTracks()[0];
    Object.defineProperty(navigator,'mediaDevices',{value:{
      getUserMedia:async()=>{throw Error('Must observe actual call track');},
      enumerateDevices:async()=>[{kind:'audioinput',deviceId:'fixture',label:'Fixture microphone'}]
    }});
  });
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  await page.evaluate(()=>window.mount());
  await page.waitForFunction(()=>Number(document.querySelector('meter')?.value)>0);
  await page.getByRole('button',{name:'Test microphone',exact:true}).click();
  await page.getByLabel('Microphone',{exact:true}).selectOption('fixture');
  assert.equal(await page.evaluate(()=>window.selected),'fixture');
  await page.waitForFunction(()=>document.body.textContent.includes('Voice detected.'));
  await page.evaluate(()=>{window.callTrack.enabled=false;});
  await page.waitForFunction(()=>document.body.textContent.includes('Microphone unavailable or muted'));
  assert.equal(await page.locator('meter').inputValue().catch(()=>page.locator('meter').getAttribute('value')),'0');
  await page.evaluate(()=>window.root.unmount());
  assert.equal(await page.evaluate(()=>window.callTrack.readyState),'live','cleanup must never stop the call microphone');
  assert.deepEqual(errors,[]);
  await page.evaluate(async()=>{window.callTrack.stop();window.tone.stop();await window.context.close();});
  console.log('PASS: call microphone meter detects audio and mute; selected device applies; cleanup preserves call track.');
} finally {await browser.close();}
