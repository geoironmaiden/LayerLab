/** Human-reviewable rule engine: conservative defaults, never a substitute for calibration. */
export const PRINTERS = {
 flashforge5mpro:{name:'Flashforge Adventurer 5M Pro',bed:[220,220,220],travel:600,accel:20000,direct:true,enclosed:true,basePreset:'0.30mm Standard @Flashforge AD5M Pro 0.6 Nozzle',orcafull:'Flashforge Adventurer 5M Pro 0.6 Nozzle'},
 flashforge5m:{name:'Flashforge Adventurer 5M',bed:[220,220,220],travel:600,accel:20000,direct:true,enclosed:false},
 bambua1:{name:'Bambu Lab A1',bed:[256,256,256],travel:500,accel:10000,direct:true,enclosed:false},
 bambup1s:{name:'Bambu Lab P1S',bed:[256,256,256],travel:500,accel:20000,direct:true,enclosed:true},
 prusamk4s:{name:'Original Prusa MK4S',bed:[250,210,220],travel:400,accel:8000,direct:true,enclosed:false},
 crealityk1:{name:'Creality K1',bed:[220,220,250],travel:600,accel:20000,direct:true,enclosed:true},
 custom:{name:'Custom FDM printer',bed:[220,220,220],travel:500,accel:10000,direct:true,enclosed:false}
};
export const MATERIALS = {
 inlandpla:{label:'Inland PLA Pro',family:'PLA',range:[205,225],bed:[45,60],density:1.24,flow06:16,fan:[35,100],aux:0,retract:1.1,layerTime:8,notes:'Inland PLA Pro / PLA+ manufacturer nozzle range: 205–225°C. These are conservative starting values, not a tuned temperature tower.'},
 pla:{label:'Generic PLA',family:'PLA',range:[195,225],bed:[45,65],density:1.24,flow06:17,fan:[35,100],aux:0,retract:1.0,layerTime:8,notes:'Generic range only. The filament maker’s specification overrides these assumptions.'},
 petg:{label:'Generic PETG',family:'PETG',range:[225,250],bed:[65,85],density:1.27,flow06:12,fan:[15,60],aux:0,retract:.9,layerTime:9,notes:'PETG can bond strongly to smooth PEI; use a suitable release interface as recommended for your plate.'},
 abs:{label:'Generic ABS',family:'ABS',range:[235,260],bed:[90,110],density:1.04,flow06:13,fan:[0,20],aux:0,retract:1,layerTime:6,notes:'Use an enclosure and ventilation suited to ABS. Avoid cold drafts.'},
 asa:{label:'Generic ASA',family:'ASA',range:[245,270],bed:[90,110],density:1.07,flow06:12,fan:[0,20],aux:0,retract:1,layerTime:6,notes:'Use an enclosure and appropriate ventilation. ASA is prone to warping in an open machine.'},
 tpu:{label:'Generic TPU 95A',family:'TPU',range:[210,235],bed:[35,60],density:1.20,flow06:4,fan:[30,70],aux:0,retract:.6,layerTime:10,notes:'Flexible filament needs slow feed and minimal retraction. Direct drive is strongly preferred.'},
 placf:{label:'Generic PLA-CF',family:'PLA-CF',range:[210,240],bed:[45,65],density:1.25,flow06:10,fan:[20,70],aux:0,retract:.8,layerTime:8,notes:'Abrasive carbon-filled filament requires a hardened nozzle. Check the filament maker’s minimum nozzle diameter.'},
 custom:{label:'Custom filament',family:'Custom',range:[205,225],bed:[45,60],density:1.24,flow06:12,fan:[35,95],aux:0,retract:1,layerTime:8,notes:'Custom material values are user-supplied and require independent validation.'}
};
export const MODES = {
 balanced:{name:'Balanced',description:'A practical blend of surface finish, speed and dependable layer bonding.',layer:.50,outer:85,inner:120,sparse:130,solid:110,top:70,first:30,firstInfill:40,wall:3,infill:15,topLayers:4,bottomLayers:4,accel:8000,outerAccel:3000,topAccel:1800,fanShift:0,flowFactor:1},
 speed:{name:'Speed',description:'Larger layers and fewer shells for faster prototypes. Verify flow before pushing speed.',layer:.65,outer:120,inner:170,sparse:185,solid:150,top:95,first:35,firstInfill:45,wall:2,infill:12,topLayers:3,bottomLayers:3,accel:10000,outerAccel:4200,topAccel:2400,fanShift:0,flowFactor:1},
 quality:{name:'Quality',description:'Thinner layers, slower outer walls and gentler acceleration for cleaner surfaces.',layer:.40,outer:55,inner:95,sparse:100,solid:90,top:45,first:25,firstInfill:30,wall:3,infill:15,topLayers:5,bottomLayers:4,accel:5500,outerAccel:1800,topAccel:1000,fanShift:5,flowFactor:.9},
 strength:{name:'Strength',description:'Extra shells and stronger infill to favor functional durability over material savings.',layer:.50,outer:65,inner:105,sparse:115,solid:100,top:55,first:25,firstInfill:35,wall:4,infill:25,topLayers:5,bottomLayers:5,accel:6500,outerAccel:2400,topAccel:1400,fanShift:-10,flowFactor:.95}
};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const round=(v,n=0)=>Number(v.toFixed(n));
export function materialDefaultFlow(mat,nozzle){return round(mat.flow06*Math.pow(nozzle/.6,.67),1);}
export function estimateFit(model,printer){if(!model)return null;const [x,y,z]=model.size,[bx,by,bz]=printer.bed;const current=x<=bx&&y<=by&&z<=bz,rotated=y<=bx&&x<=by&&z<=bz;return {current,rotated,fits:current||rotated,clearance:[bx-x,by-y,bz-z]};}
export function recommend(cfg,model){
 const mode=MODES[cfg.mode]||MODES.balanced;let printer=PRINTERS[cfg.printer]||PRINTERS.flashforge5mpro;
 if(cfg.printer==='custom')printer={...printer,name:cfg.customPrinterName||'Custom FDM printer',bed:cfg.bed.map(Number),travel:Number(cfg.machineTravel),accel:Number(cfg.machineAccel),direct:!!cfg.directDrive,enclosed:!!cfg.enclosed};
 const baseMat=MATERIALS[cfg.material]||MATERIALS.inlandpla;
 const mat={...baseMat,label:cfg.customFilamentName?.trim()||baseMat.label,range:[cfg.nozzleMin,cfg.nozzleMax].map(Number).sort((a,b)=>a-b),bed:[cfg.bedMin,cfg.bedMax].map(Number).sort((a,b)=>a-b),density:Number(cfg.density),flow06:Number(cfg.maxFlow)};
 const nozzle=Number(cfg.nozzle),lineWidth=round(nozzle*1.05,2),outerWidth=round(nozzle*1.03,2),layer=round(clamp(nozzle*mode.layer,.08,nozzle*.75),2),firstLayer=round(clamp(Math.min(layer,nozzle*.5),.08,nozzle*.6),2);
 const speedScale=clamp(nozzle/.6,.55,1.4);const materialSpeed=mat.family==='TPU'?.5:mat.family==='PETG'?.85:mat.family==='ABS'||mat.family==='ASA'?.85:1;
 const speeds={first:round(mode.first*materialSpeed),firstInfill:round(mode.firstInfill*materialSpeed),outer:round(mode.outer*speedScale*materialSpeed),inner:round(mode.inner*speedScale*materialSpeed),sparse:round(mode.sparse*speedScale*materialSpeed),solid:round(mode.solid*speedScale*materialSpeed),top:round(mode.top*speedScale*materialSpeed),travel:Math.min(round(printer.travel*.65),350),bridge:mat.family==='TPU'?15:25};
 const acceleration={normal:Math.min(printer.accel,mode.accel),outer:Math.min(printer.accel,mode.outerAccel),inner:Math.min(printer.accel,Math.round(mode.accel*.7)),first:Math.min(printer.accel,500),top:Math.min(printer.accel,mode.topAccel),travel:Math.min(printer.accel,10000)};
 const nozzleMid=cfg.material==='inlandpla'?220:(mat.range[0]+mat.range[1])/2;
 const modifier=cfg.mode==='speed'?3:cfg.mode==='quality'?-3:cfg.mode==='strength'?2:0;
 const temp=round(clamp(nozzleMid+modifier,mat.range[0],mat.range[1]));
 const initialTemp=round(clamp(temp+5,mat.range[0],mat.range[1]));
 const bedBase=cfg.material==='inlandpla'?55:mat.bed[0]+(mat.bed[1]-mat.bed[0])*.62;
 const bed=round(clamp(bedBase,mat.bed[0],mat.bed[1]));const bedInitial=round(clamp(bed+5,mat.bed[0],mat.bed[1]));
 const maxFlow=round(Math.max(1,Number(cfg.maxFlow))*mode.flowFactor,1);
 const limit=round(maxFlow/(layer*outerWidth),1),effectiveOuter=round(Math.min(speeds.outer,limit),1);
 let fanMin=clamp(mat.fan[0]+mode.fanShift,0,100),fanMax=clamp(mat.fan[1]+mode.fanShift,fanMin,100);
 if(mat.family==='PLA'||mat.family==='PLA-CF'){if(cfg.mode==='strength')fanMax=Math.min(85,fanMax);}
 const fit=estimateFit(model,printer),warnings=[],tips=[];
 if(model){if(!fit.fits)warnings.push('The model exceeds this printer’s build volume in both current and 90° XY orientations. Resize or split it.');else if(!fit.current&&fit.rotated)warnings.push('The model fits only if rotated 90° around Z. Rotate it in the slicer.');
  else tips.push(`Model fits the selected build volume: ${model.size.map(x=>round(x,1)).join(' × ')} mm.`);
  if(model.size[2]>110&&Math.min(model.size[0],model.size[1])<25)warnings.push('Tall, narrow geometry may wobble; consider a brim, slower outer walls and gentle acceleration.');
  if(model.downwardArea>model.area*.12)tips.push('Some downward-facing triangles were detected. Inspect overhang and bridge preview in your slicer before deciding on supports.');
 }
 if(cfg.material==='placf'&&cfg.nozzleMaterial!=='hardened')warnings.push('PLA-CF is abrasive. Fit a hardened nozzle before printing.');
 if((mat.family==='ABS'||mat.family==='ASA')&&!printer.enclosed)warnings.push(`${mat.family} is prone to warping in open printers; an enclosure and suitable ventilation are recommended.`);
 if(mat.family==='TPU'&&!printer.direct)warnings.push('TPU is challenging in Bowden extruders; reduce speed and check the filament path.');
 if(cfg.dry==='unknown')warnings.push('Unknown/damp filament can string or under-extrude. Dry using the filament maker’s instructions before tuning.');
 if(cfg.plate==='smooth'&&mat.family==='PETG')warnings.push('PETG may stick too strongly to smooth PEI. Follow plate maker guidance for a release agent.');
 if(cfg.purpose==='mechanical')warnings.push('For structural/load-bearing parts, printed properties require physical testing. These presets do not certify strength.');
 if(initialTemp===mat.range[1]&&cfg.mode==='speed')tips.push('First-layer nozzle temperature reaches the upper end of your specified filament range. Check the spool label.');
 const brim=cfg.adhesion==='brim'||(cfg.adhesion==='auto'&& !!model &&(model.size[2]>85&&Math.min(...model.size.slice(0,2))<40 || ['ABS','ASA'].includes(mat.family)));
 let supports='Check sliced overhangs';if(cfg.support==='off')supports='Disabled (user choice)';if(cfg.support==='normal')supports='Normal, build plate only';if(cfg.support==='tree')supports='Organic/tree, build plate only';
 tips.push(`Requested outer wall speed: ${speeds.outer} mm/s; flow-limited at this layer and line width to ≈${limit} mm/s. Effective upper bound ≈${effectiveOuter} mm/s.`);
 tips.push('Start with a temperature tower, flow ratio calibration and pressure-advance test. Do not assume a preset is automatically calibrated.');
 tips.push('Exact print time and material consumption require actual slicing in OrcaSlicer; this website does not generate G-code.');
 if(cfg.support==='auto')tips.push('Support choice is intentionally left for slicer preview: geometry alone cannot reliably determine accessible overhangs or bridges.');
 return {cfg,mode,printer,mat,nozzle,layer,firstLayer,lineWidth,outerWidth,speeds,acceleration,temps:{nozzle:temp,nozzleInitial:initialTemp,bed,bedInitial},maxFlow,limit,effectiveOuter,fanMin,fanMax,fanOffLayers:2,minLayerTime:mat.layerTime,flowRatio:mat.family==='PLA'?.98:1,pressureAdvance:mat.family==='PLA'?.025:mat.family==='TPU'?.045:.03,retraction:printer.direct?mat.retract:Math.max(2.5,mat.retract*3),walls:mode.wall,topLayers:mode.topLayers,bottomLayers:mode.bottomLayers,infill:mode.infill,pattern:'gyroid',brim,supports,fit,warnings,tips};
}
export function settingsRows(r,tab){
 const s=r.speeds,a=r.acceleration,t=r.temps;
 const rows={
 speeds:[['First layer',`${s.first} mm/s`],['First layer infill',`${s.firstInfill} mm/s`],['Outer wall',`${s.outer} mm/s`],['Outer wall flow-limited ceiling',`≈ ${r.effectiveOuter} mm/s`],['Inner wall',`${s.inner} mm/s`],['Sparse infill',`${s.sparse} mm/s`],['Internal solid infill',`${s.solid} mm/s`],['Top surface',`${s.top} mm/s`],['Travel',`${s.travel} mm/s`],['Bridge',`${s.bridge} mm/s`]],
 quality:[['Layer height',`${r.layer} mm`],['First layer height',`${r.firstLayer} mm`],['Standard line width',`${r.lineWidth} mm`],['Outer wall line width',`${r.outerWidth} mm`],['Wall loops',String(r.walls)],['Top / bottom shell layers',`${r.topLayers} / ${r.bottomLayers}`],['Sparse infill',`${r.infill}% ${r.pattern}`],['Supports',r.supports],['Outer brim',r.brim?'5 mm recommended':'Not recommended by default']],
 filament:[['Filament',r.mat.label],['Nozzle — first layer',`${t.nozzleInitial} °C`],['Nozzle — other layers',`${t.nozzle} °C`],['Bed — first layer',`${t.bedInitial} °C`],['Bed — other layers',`${t.bed} °C`],['Manufacturer / user nozzle range',`${r.mat.range[0]}–${r.mat.range[1]} °C`],['Maximum volumetric speed',`${r.maxFlow} mm³/s`],['Part cooling (min – max)',`${r.fanMin}–${r.fanMax}%`],['Fan off for first layers',String(r.fanOffLayers)],['Auxiliary fan','0% initially'],['Minimum layer time',`${r.minLayerTime} s`]],
 advanced:[['Normal acceleration',`${a.normal} mm/s²`],['Outer wall acceleration',`${a.outer} mm/s²`],['Inner wall acceleration',`${a.inner} mm/s²`],['Top surface acceleration',`${a.top} mm/s²`],['First layer acceleration',`${a.first} mm/s²`],['Travel acceleration',`${a.travel} mm/s²`],['Flow ratio (uncalibrated)',r.flowRatio.toFixed(3)],['Pressure advance (starting guess)',r.pressureAdvance.toFixed(3)],['Retraction (starting guess)',`${round(r.retraction,2)} mm`],['Infill pattern',r.pattern]]
 };return rows[tab]||rows.speeds;
}
function slug(s){return String(s).replace(/[^a-z0-9._-]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,80);}
export function exportProcess(r){const m=r.mode,n=r.nozzle;
 const name=`LayerLab ${m.name} ${r.mat.label} ${n}mm @ ${r.printer.name}`;
 const ob={type:'process',from:'User',name,print_settings_id:name,layer_height:String(r.layer),initial_layer_print_height:String(r.firstLayer),line_width:String(r.lineWidth),outer_wall_line_width:String(r.outerWidth),inner_wall_line_width:String(r.lineWidth),top_surface_line_width:String(r.outerWidth),initial_layer_line_width:String(r.lineWidth),sparse_infill_line_width:String(r.lineWidth),outer_wall_speed:String(r.speeds.outer),inner_wall_speed:String(r.speeds.inner),sparse_infill_speed:String(r.speeds.sparse),internal_solid_infill_speed:String(r.speeds.solid),top_surface_speed:String(r.speeds.top),initial_layer_speed:String(r.speeds.first),initial_layer_infill_speed:String(r.speeds.firstInfill),bridge_speed:String(r.speeds.bridge),travel_speed:String(r.speeds.travel),default_acceleration:String(r.acceleration.normal),outer_wall_acceleration:String(r.acceleration.outer),inner_wall_acceleration:String(r.acceleration.inner),top_surface_acceleration:String(r.acceleration.top),initial_layer_acceleration:String(r.acceleration.first),travel_acceleration:String(r.acceleration.travel),wall_loops:String(r.walls),top_shell_layers:String(r.topLayers),bottom_shell_layers:String(r.bottomLayers),sparse_infill_density:`${r.infill}%`,sparse_infill_pattern:r.pattern,seam_position:'aligned',enable_support:r.cfg.support==='off'?'0':r.cfg.support==='auto'?'0':'1',brim_type:r.brim?'outer_brim':'no_brim',brim_width:r.brim?'5':'0'};
 if(r.cfg.basePreset?.trim())ob.inherits=r.cfg.basePreset.trim();
 return {filename:`LayerLab_${slug(r.mat.label)}_${slug(m.name)}_${n}mm_Process.json`,data:ob};
}
export function exportFilament(r){const name=`LayerLab ${r.mat.label} ${r.nozzle}mm ${r.mode.name}`;
 const o={type:'filament',from:'User',name,filament_settings_id:[name],filament_vendor:[r.cfg.material==='inlandpla'?'INLAND':'Generic'],filament_type:[r.mat.family==='PLA-CF'?'PLA':r.mat.family==='Custom'?'PLA':r.mat.family],filament_diameter:['1.75'],filament_density:[String(r.mat.density)],nozzle_temperature:[String(r.temps.nozzle)],nozzle_temperature_initial_layer:[String(r.temps.nozzleInitial)],textured_plate_temp:[String(r.temps.bed)],textured_plate_temp_initial_layer:[String(r.temps.bedInitial)],hot_plate_temp:[String(r.temps.bed)],hot_plate_temp_initial_layer:[String(r.temps.bedInitial)],filament_max_volumetric_speed:[String(r.maxFlow)],filament_flow_ratio:[String(r.flowRatio)],fan_min_speed:[String(r.fanMin)],fan_max_speed:[String(r.fanMax)],close_fan_the_first_x_layers:[String(r.fanOffLayers)],slow_down_layer_time:[String(r.minLayerTime)],additional_cooling_fan_speed:['0']};
 if(r.cfg.printer==='flashforge5mpro'&&r.nozzle===.6)o.compatible_printers=[PRINTERS.flashforge5mpro.orcafull];
 return {filename:`LayerLab_${slug(r.mat.label)}_${slug(r.mode.name)}_${r.nozzle}mm_Filament.json`,data:o};
}
export function exportReport(r,model){return {about:'LayerLab recommendation, NOT sliced G-code and not a verified material calibration',generatedAt:new Date().toISOString(),machine:r.printer,model:model?{name:model.name,size_mm:model.size,triangle_count:model.count,orientation_fit:r.fit,estimated_mesh_enclosed_volume_mm3:model.volume,mesh_volume_caveat:'Mathematical signed shell volume only; unreliable for open/nonmanifold models. This is NOT filament consumption.'}:null,material:r.mat,priority:r.mode.name,layer_height_mm:r.layer,first_layer_height_mm:r.firstLayer,line_width_mm:r.lineWidth,wall_count:r.walls,infill_percent:r.infill,speed_mm_s:r.speeds,effective_outer_wall_cap_mm_s:r.effectiveOuter,acceleration_mm_s2:r.acceleration,temperatures_C:r.temps,max_flow_mm3_s:r.maxFlow,fan_min_percent:r.fanMin,fan_max_percent:r.fanMax,retraction_mm:r.retraction,pressure_advance_start:r.pressureAdvance,flow_ratio_start:r.flowRatio,supports:r.supports,brim:r.brim,warnings:r.warnings,notes:r.tips,calibrationRequired:true,exactTimeRequiresSlicer:true};}
