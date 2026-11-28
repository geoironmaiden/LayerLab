import {analyzeModel,ModelViewer} from './model.js';
import {tr,translateMessage,setLanguage,getLanguage,applyTranslations} from './i18n.js';
import {PRINTERS,MATERIALS,MODES,recommend,materialDefaultFlow,settingsRows,exportProcess,exportFilament,exportReport} from './engine.js';
const $=id=>document.getElementById(id);
const els={};
for(const id of ['printerSelect','nozzleSelect','nozzleMaterial','customPrinter','bedX','bedY','bedZ','machineTravel','machineAccel','directDrive','enclosed','filamentSelect','plateSelect','spoolPrice','basePreset','materialDetails','customFilamentName','density','nozzleMin','nozzleMax','bedMin','bedMax','maxFlow','purposeSelect','supportSelect','adhesionSelect','drySelect','generateBtn','dropzone','modelFile','modelCanvas','empty-model','viewer-wrap','modelSummary','modelName','modelSize','dimensionsText','trianglesText','fitText','volumeText','modelAlerts','fileError','clearModelBtn','changeModelBtn','metricLayer','metricNozzle','metricBed','metricFlow','resultName','resultDescription','confidence','settingsTable','advice','downloadProcess','downloadFilament','downloadReport','resetBtn'])els[id]=$(id);
const state={model:null,viewer:new ModelViewer(els.modelCanvas),result:null,activeTab:'speeds',loading:false,flowUserEdited:false};
function num(id){return Number(els[id].value);}
const fmt=n=>Number(n).toLocaleString('en-US',{maximumFractionDigits:2});
function config(){return {printer:els.printerSelect.value,nozzle:num('nozzleSelect'),nozzleMaterial:els.nozzleMaterial.value,bed:[num('bedX'),num('bedY'),num('bedZ')],machineTravel:num('machineTravel'),machineAccel:num('machineAccel'),directDrive:els.directDrive.checked,enclosed:els.enclosed.checked,material:els.filamentSelect.value,plate:els.plateSelect.value,spoolPrice:num('spoolPrice'),customFilamentName:els.customFilamentName.value,density:num('density'),nozzleMin:num('nozzleMin'),nozzleMax:num('nozzleMax'),bedMin:num('bedMin'),bedMax:num('bedMax'),maxFlow:num('maxFlow'),purpose:els.purposeSelect.value,support:els.supportSelect.value,adhesion:els.adhesionSelect.value,dry:els.drySelect.value,basePreset:els.basePreset.value,mode:document.querySelector('[name="priority"]:checked')?.value||'balanced'};}
function setPrinterDefaults(){const p=PRINTERS[els.printerSelect.value]||PRINTERS.custom;[els.bedX.value,els.bedY.value,els.bedZ.value]=p.bed;els.machineTravel.value=p.travel;els.machineAccel.value=p.accel;els.directDrive.checked=p.direct;els.enclosed.checked=p.enclosed;els.customPrinter.hidden=els.printerSelect.value!=='custom';if(els.printerSelect.value==='custom')els.customPrinter.open=true;els.basePreset.value=els.printerSelect.value==='flashforge5mpro'&&num('nozzleSelect')===.6?p.basePreset||'':'';}
function setMaterialDefaults(){const m=MATERIALS[els.filamentSelect.value]||MATERIALS.custom;els.customFilamentName.value=m.label;els.density.value=m.density;els.nozzleMin.value=m.range[0];els.nozzleMax.value=m.range[1];els.bedMin.value=m.bed[0];els.bedMax.value=m.bed[1];els.maxFlow.value=materialDefaultFlow(m,num('nozzleSelect'));state.flowUserEdited=false;if(els.filamentSelect.value==='custom')els.materialDetails.open=true;}
function escapeHtml(t){return String(t??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}
function render(){
 const r=state.result=recommend(config(),state.model);els.resultName.textContent=`${tr(r.mode.name)} / ${tr(r.mat.label)}`;els.resultDescription.textContent=translateMessage(r.mode.description);
 els.metricLayer.innerHTML=`${fmt(r.layer)} <em>mm</em>`;els.metricNozzle.innerHTML=`${fmt(r.temps.nozzle)} <em>°C</em>`;els.metricBed.innerHTML=`${fmt(r.temps.bed)} <em>°C</em>`;els.metricFlow.innerHTML=`${fmt(r.maxFlow)} <em>mm³/s</em>`;
 els.settingsTable.innerHTML=settingsRows(r,state.activeTab).map(([k,v])=>`<div class="item"><span>${escapeHtml(tr(k))}</span><strong>${escapeHtml(translateMessage(v))}</strong></div>`).join('');
 const warn=r.warnings.map(s=>`<div class="tip warn">⚠ ${escapeHtml(translateMessage(s))}</div>`);const tip=r.tips.map(s=>`<div class="tip">↗ ${escapeHtml(translateMessage(s))}</div>`);
 if(r.mat.notes)tip.unshift(`<div class="tip">ⓘ ${escapeHtml(translateMessage(r.mat.notes))}</div>`);
 els.advice.innerHTML=[...warn,...tip].join('');els.confidence.textContent=tr('STARTING PROFILE · CALIBRATE');
 if(state.model)renderModelSummary(r);
 applyTranslations();
 try{localStorage.setItem('layerlab-settings',JSON.stringify(config()));}catch{}
}
function renderModelSummary(r){const m=state.model;els.modelName.textContent=m.name;els.modelSize.textContent=`${(m.bytes/1024).toFixed(1)} KB · ${m.extension.toUpperCase()} · ${tr('Local analysis')}`;
 els.dimensionsText.textContent=`${m.size.map(v=>fmt(v.toFixed(1))).join(' × ')} mm`;
 els.trianglesText.textContent=fmt(m.count);els.fitText.textContent=r.fit.fits?r.fit.current?tr('Fits ✓'):tr('Rotate 90°'):tr('Too large ✕');els.fitText.style.color=r.fit.fits?'#baf1a6':'#ffc978';
 els.volumeText.textContent=`≈ ${fmt(m.volume/1000)} cm³ shell*`;
 const msgs=[r.fit.fits?`<div class="notice good">${tr('Build volume fit passes the bounding-box check; confirm placement and orientation in OrcaSlicer.')}</div>`:`<div class="notice">${tr('Current object is too large for this build volume. It must be scaled, split or moved to a larger machine.')}</div>`,`<div class="notice">${tr('*Enclosed shell volume is derived from triangle geometry. It is NOT filament usage, and may be invalid if the mesh is not watertight.')}</div>`];
 els.modelAlerts.innerHTML=msgs.join('');
}
function setModelVisible(visible){els['empty-model'].classList.toggle('hidden',visible);els['viewer-wrap'].classList.toggle('hidden',!visible);els.modelSummary.classList.toggle('hidden',!visible);}
async function openModel(file){if(!file)return;els.fileError.classList.add('hidden');if(state.loading)return;state.loading=true;els.fileError.textContent=tr('Analyzing model locally…');els.fileError.classList.remove('hidden');
 try{const model=await analyzeModel(file);state.model=model;setModelVisible(true);state.viewer.show(model);els.fileError.classList.add('hidden');render();}
 catch(e){els.fileError.textContent=translateMessage(e.message||'This model could not be read.');els.fileError.classList.remove('hidden');}
 finally{state.loading=false;els.modelFile.value='';}
}
function clearModel(){state.model=null;setModelVisible(false);els.modelSummary.classList.add('hidden');els.fileError.classList.add('hidden');render();}
function download(filename,text,mime){const blob=new Blob([text],{type:mime}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function dataReady(){if(!state.result)render();return state.result;}
function downloadJSON(pkg){download(pkg.filename,JSON.stringify(pkg.data,null,2)+'\n','application/json');}
function downloadReport(){const r=dataReady(),report=exportReport(r,state.model);
 const lines=[`LAYERLAB / PRINT PROFILE REPORT`,`=================================`,`Model: ${state.model?.name||'No model uploaded'}`,`Machine: ${r.printer.name} / ${r.nozzle} mm nozzle`,`Filament: ${r.mat.label}`,`Mode: ${r.mode.name}`,``,`Quality`,`  Layer height: ${r.layer} mm`,`  First layer height: ${r.firstLayer} mm`,`  Line width: ${r.lineWidth} mm`,`  Walls: ${r.walls}`,`  Top/bottom solid layers: ${r.topLayers}/${r.bottomLayers}`,`  Infill: ${r.infill}% ${r.pattern}`,``,`Filament`,`  Nozzle initial/other: ${r.temps.nozzleInitial}/${r.temps.nozzle} °C`,`  Bed initial/other: ${r.temps.bedInitial}/${r.temps.bed} °C`,`  Max volumetric flow: ${r.maxFlow} mm³/s`,`  Cooling range: ${r.fanMin}–${r.fanMax}%`,``,`Speed`,`  Outer/inner wall: ${r.speeds.outer}/${r.speeds.inner} mm/s`,`  Actual outer flow ceiling: ≈${r.effectiveOuter} mm/s`,`  Sparse infill/top: ${r.speeds.sparse}/${r.speeds.top} mm/s`,`  Travel: ${r.speeds.travel} mm/s`,``,`Acceleration`,`  Normal: ${r.acceleration.normal} mm/s²`,`  Outer wall: ${r.acceleration.outer} mm/s²`,`  Top surface: ${r.acceleration.top} mm/s²`,``,`Supports: ${r.supports}`,`Brim: ${r.brim?'5 mm':'No'}`,``,`Warnings:`,...(r.warnings.length?r.warnings.map(x=>`  - ${x}`):['  None from basic checks']),``,`Notes:`,...r.tips.map(x=>`  - ${x}`),``,`CRITICAL: NOT sliced. Exact print time, supports, filament mass, and toolpaths must be verified in your slicer.`, ``,`Machine-readable data follows:`,JSON.stringify(report,null,2)].join('\n');
 download(`LayerLab_${r.mode.name}_Report.txt`,lines,'text/plain;charset=utf-8');}
function bindEvents(){
 for(const button of document.querySelectorAll('[data-language]'))button.addEventListener('click',()=>{setLanguage(button.dataset.language);render();});
 els.dropzone.addEventListener('click',e=>{if(e.target.closest('button'))return;els.modelFile.click();});els.dropzone.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();els.modelFile.click();}});
 els.modelFile.addEventListener('change',e=>openModel(e.target.files?.[0]));
 for(const evt of ['dragenter','dragover'])els.dropzone.addEventListener(evt,e=>{e.preventDefault();els.dropzone.classList.add('drag');});
 for(const evt of ['dragleave','drop'])els.dropzone.addEventListener(evt,e=>{e.preventDefault();els.dropzone.classList.remove('drag');});
 els.dropzone.addEventListener('drop',e=>openModel(Array.from(e.dataTransfer?.files||[])[0]));
 els.changeModelBtn.addEventListener('click',e=>{e.stopPropagation();els.modelFile.click();});els.clearModelBtn.addEventListener('click',e=>{e.stopPropagation();clearModel();});
 els.printerSelect.addEventListener('change',()=>{setPrinterDefaults();render();});
 els.filamentSelect.addEventListener('change',()=>{setMaterialDefaults();render();});
 els.nozzleSelect.addEventListener('change',()=>{if(!state.flowUserEdited)els.maxFlow.value=materialDefaultFlow(MATERIALS[els.filamentSelect.value]||MATERIALS.custom,num('nozzleSelect'));els.basePreset.value=els.printerSelect.value==='flashforge5mpro'&&num('nozzleSelect')===.6?PRINTERS.flashforge5mpro.basePreset:'';render();});
 els.maxFlow.addEventListener('input',()=>state.flowUserEdited=true);
 for(const input of document.querySelectorAll('input,select')){if(['modelFile','printerSelect','filamentSelect','nozzleSelect'].includes(input.id))continue;input.addEventListener(input.type==='radio'||input.type==='checkbox'?'change':'input',()=>render());}
 els.generateBtn.addEventListener('click',()=>{$('results').scrollIntoView({behavior:'smooth',block:'start'});render();});
 for(const t of document.querySelectorAll('.tab'))t.addEventListener('click',()=>{state.activeTab=t.dataset.tab;for(const x of document.querySelectorAll('.tab')){x.classList.toggle('active',x===t);x.setAttribute('aria-selected',x===t?'true':'false');}render();});
 els.downloadProcess.addEventListener('click',()=>downloadJSON(exportProcess(dataReady())));
 els.downloadFilament.addEventListener('click',()=>downloadJSON(exportFilament(dataReady())));
 els.downloadReport.addEventListener('click',downloadReport);
 els.resetBtn.addEventListener('click',()=>{try{localStorage.removeItem('layerlab-settings');}catch{};for(const el of document.querySelectorAll('input:not([type="file"]),select')){if(el.type==='radio')el.checked=el.value==='balanced';else if(el.type==='checkbox')el.checked=el.defaultChecked;else if(el.tagName==='SELECT')el.selectedIndex=0;else el.value=el.defaultValue;}els.printerSelect.value='flashforge5mpro';els.filamentSelect.value='inlandpla';els.nozzleSelect.value='.6';els.nozzleMaterial.value='hardened';els.spoolPrice.value='20';setPrinterDefaults();setMaterialDefaults();clearModel();scrollTo({top:0,behavior:'smooth'});});
}
function restore(){let stored;try{stored=JSON.parse(localStorage.getItem('layerlab-settings')||'null');}catch{}if(!stored)return;
 const map={printer:'printerSelect',nozzle:'nozzleSelect',nozzleMaterial:'nozzleMaterial',material:'filamentSelect',plate:'plateSelect',basePreset:'basePreset',spoolPrice:'spoolPrice',customFilamentName:'customFilamentName',density:'density',nozzleMin:'nozzleMin',nozzleMax:'nozzleMax',bedMin:'bedMin',bedMax:'bedMax',maxFlow:'maxFlow',purpose:'purposeSelect',support:'supportSelect',adhesion:'adhesionSelect',dry:'drySelect',machineTravel:'machineTravel',machineAccel:'machineAccel'};
 for(const [k,id] of Object.entries(map)){if(stored[k]!=null&&els[id])els[id].value=stored[k];}
 if(Array.isArray(stored.bed))for(let i=0;i<3;i++)els[['bedX','bedY','bedZ'][i]].value=stored.bed[i];
 for(const id of ['directDrive','enclosed'])if(stored[id]!=null)els[id].checked=stored[id];
 if(MODES[stored.mode])document.querySelector(`[name="priority"][value="${stored.mode}"]`).checked=true;
 if(stored.maxFlow!=null)state.flowUserEdited=true;els.customPrinter.hidden=els.printerSelect.value!=='custom';
}
bindEvents();setPrinterDefaults();setMaterialDefaults();restore();render();
if('serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
