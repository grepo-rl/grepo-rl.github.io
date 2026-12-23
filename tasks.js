(() => {
  'use strict';
  const root=document.getElementById('tasks');
  const $=s=>root.querySelector(s);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const low=reduced.matches, available=()=>!document.hidden;
  const visible=el=>el.getBoundingClientRect().bottom>0 && el.getBoundingClientRect().top<innerHeight;
  const play=v=>v.play().catch(()=>{});
  const press=(buttons,i)=>buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
  let renderRounds;
  function grow (node, paint, duration = 1650) {
    if (reduced.matches) {
      paint(1);
      return () => {};
    }
    let frame, start, done = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && entry.intersectionRatio >= .28) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else if (!entry.isIntersecting && frame) finish();
    }, {threshold: [0,.28]});
    function finish(complete=true) {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener('change',finish);
      if (complete) paint(1);
    }
    function tick(time) {
      if (document.hidden) {
        start = undefined;
        frame = requestAnimationFrame(tick);
        return;
      }
      start ??= time;
      const t = Math.min((time - start)/duration,1);
      if (t === 1) return finish();
      paint(t*(.64 + .36*t*(3-2*t)));
      frame = requestAnimationFrame(tick);
    }
    paint(0);
    observer.observe(node);
    reduced.addEventListener('change',finish);
    return finish;
  };

// Each list starts at the shared base policy (iteration zero).
// The shorter DICE-RL run ends at iteration two. Later entries do not exist.
(() => {
  'use strict';
  const trials = {"drawer":{"Base":40,"GREPO":[40,45,60,75,70,90],"DICE-RL":[40,45,50,50,60,65]},"flower":{"Base":20,"GREPO":[20,20,25,40,55,65],"DICE-RL":[20,30,40,45,55,55]},"cap":{"Base":20,"GREPO":[20,35,30,45,50,60],"DICE-RL":[20,15,0]}};
  renderRounds = (root,name) => {
  const methods = [
    {name:'GREPO', color:'#8E56B7', width:1.339, dash:[]},
    {name:'DICE-RL', color:'#4779BB', width:1.12, dash:[3.049,1.479]},
    {name:'Base', color:'#848F9C', width:.83, dash:[2.249,1.499]}
  ];
  const [grepo, dice, base] = methods;
  const line = (m, k, path) => '<path d="'+path+'" fill="none" stroke="'+m.color+'" stroke-linejoin="round" stroke-width="'+m.width*k+'"'+
    (m.dash.length?' stroke-dasharray="'+m.dash.map(d => d*k).join(' ')+'"':'')+'/>';
  function mark(m, k, x, y, overlap=false) {
    // In the two tied rounds the paper puts a smaller disc inside a larger square.
    if (m === dice) {
      const side = (overlap ? 4.06 : 3)*k;
      return '<rect x="'+(x-side/2)+'" y="'+(y-side/2)+'" width="'+side+'" height="'+side+'" fill="white" stroke="'+m.color+'" stroke-width="'+.91*k+'"/>';
    }
    const r = (m === base ? 1.65 : overlap ? 1.26 : 1.63)*k;
    return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+m.color+'" stroke="white" stroke-width="'+.36*k+'"/>';
  }
  function key(m, withLine) {
    if (!withLine) return '<svg viewBox="0 0 16 16" aria-hidden="true">'+mark(m,3.06,8,8)+'</svg>';
    return '<svg viewBox="0 0 40 16" aria-hidden="true">'+line(m,2.55,'M0 8H40')+mark(m,2.98,20,8)+'</svg>';
  }

  const series=trials[name];
  let at=series.GREPO.indexOf(Math.max(...series.GREPO.slice(1)));
  let plot, pointer, display, left, step;
  let finish, progress=1;

  function reveal() {
    const layer=plot.querySelector('.rr-series');
    if (!layer) return;
    if (progress===1) {
      layer.style.clipPath='';
      return;
    }
    const edge=left+step*5*progress;
    layer.style.clipPath='inset(-10px calc(100% - '+edge+'px) -10px -10px)';
    const round=Math.floor(5*progress);
    if (at!==round) select(round);
  }
  function select(i) {
    at=Math.max(0, Math.min(5, i));
    const g=series.GREPO[at]+'%';
    const v=series['DICE-RL'][at];
    const d=v == null ? 'Stopped' : v+'%';
    const round='Iteration '+at;
    display.innerHTML='<span>'+round+'</span><span>GREPO <b>'+g+'</b></span><span>DICE-RL <b>'+d+'</b></span>';
    plot.setAttribute('aria-valuenow',at);
    plot.setAttribute('aria-valuetext',round+', GREPO '+g+', DICE-RL '+d);
    pointer.style.transform='translateX('+(left+step*at)+'px)';
    plot.querySelectorAll('[data-iteration]').forEach((t,j) => t.classList.toggle('is-current',j===at));
  }

  function paint() {
    const w=plot.clientWidth, h=plot.clientHeight;
    if (!w || !h) return;
    const k=Math.max(2.22,Math.min(3.45,w/148));
    const margin=w<320?29:38;
    left=margin+Math.max(9,w*.042);
    step=(w-left-Math.max(12,w*.045))/5;
    const top=12, bottom=h-34;
    const x=t => left+t*step;
    const y=v => bottom-(bottom-top)*v/100;
    const grid=[0,25,50,75,100].map(v =>
      '<path stroke="'+(v%50 ? '#E8EDF3':'#D3DCE6')+'" stroke-width="'+.43*k+'" d="M'+margin+' '+y(v)+'H'+(w-2)+'"/>'+
      (v%50 ? '' : '<text text-anchor="end" x="'+(margin-7)+'" y="'+(y(v)+4)+'">'+v+'</text>')).join('');
    const ticks=series.GREPO.map((_,t) =>
      '<path stroke="#96A3B2" stroke-width="'+.51*k+'" d="M'+x(t)+' '+bottom+'v5"/>'+
      '<text data-iteration="'+t+'" text-anchor="middle" x="'+x(t)+'" y="'+(bottom+24)+'">'+t+'</text>').join('');
    const path = m => series[m.name].map((v,t)=>(t?'L':'M')+x(t)+' '+y(v)).join(' ');
    const markers = m => series[m.name].map((v,t) => t===0?'':mark(m,k,x(t),y(v),v===series[m===dice?'GREPO':'DICE-RL'][t])).join('');
    const stroke = line(grepo,k,path(grepo))+line(dice,k,path(dice))+
      mark(base,k,left,y(series.Base))+markers(dice)+markers(grepo);
    plot.querySelector('svg').innerHTML=grid+ticks+
      line(base,k,'M'+margin+' '+y(series.Base)+'H'+(w-2))+
      '<path fill="none" stroke="#96A3B2" stroke-width="'+.56*k+'" d="M'+margin+' '+top+'V'+bottom+'H'+(w-2)+'"/>'+
      '<g class="rr-series">'+stroke+'</g>';
    pointer.style.top=top+'px';
    pointer.style.height=(bottom-top)+'px';
    select(at);
    reveal();
  }
  const resize = new ResizeObserver(paint);
    const peaks=methods.map(m => m===base?series.Base:Math.max(...series[m.name].slice(1)));
    root.innerHTML=`
      <div class="rr-legend">${methods.map(m=>'<span>'+key(m,true)+m.name+'</span>').join('')}</div>
      <div class="rr-body">
        <div class="rr-axis">
          <div class="rr-title">Success (%)</div>
          <div class="rr-chart" role="slider" aria-label="Evaluation iteration" tabindex="0" aria-valuemin="0" aria-valuemax="5">
            <i></i><svg width="100%" height="100%" aria-hidden="true"></svg>
          </div>
          <div class="rr-caption">Iteration</div>
        </div>
        <div class="rr-peaks">
          <div class="rr-title">Peak</div>
          <div class="rr-values">${methods.map((m,i)=>'<span>'+key(m,false)+'<span class="rr-sr">'+m.name+' </span>'+peaks[i]+'%</span>').join('')}</div>
        </div>
      </div>
      <div class="rr-readout"></div>`;
    plot=root.querySelector('.rr-chart');
    pointer=plot.querySelector('i');
    display=root.querySelector('.rr-readout');
    plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId); seek(e)};
    plot.onpointermove=e=>{if(e.pointerType==='mouse'||plot.hasPointerCapture(e.pointerId)) seek(e)};
    function seek(e) {
      finish?.();
      const n=Math.round((e.clientX-plot.getBoundingClientRect().left-left)/step);
      if (Number.isFinite(n) && n!==at) select(n);
    }
    plot.onkeydown=e=>{
      finish?.();
      const n={ArrowRight:at+1,ArrowUp:at+1,ArrowLeft:at-1,ArrowDown:at-1,Home:0,End:5}[e.key];
      if (n!==undefined) {e.preventDefault();select(n)}
    };
    paint();
    resize.observe(plot);

      const peak=at;
      finish=grow(plot,p=>{
        progress=p;

        reveal();
        if (p===1 && plot.clientWidth) select(peak);
      }, 1720);
  };
})();

const trials=[
 ['flower','DEXMATE VEGA',[20,55,65],'The hand lifts a flower, aligns its flexible stem with the opening and lowers it into the bottle.'],
 ['drawer','DEXMATE VEGA',[40,65,90],'The left hand stows a roll of tape. The right hand pushes the drawer closed.'],
 ['cap','YAM',[20,15,60],'One arm lifts the bottle while the other unscrews the cap. The clip ends with the cap clear of the bottle and still in the gripper.']
]
// Each task keeps its own video clocks, plot, pause state and phase rail.
function setupPair(section,task){
 const $=s=>section.querySelector(s),all=s=>[...section.querySelectorAll(s)]
 const fail=$('.failure'),demo=$('.demo')
 const [name,robot,values,description]=trials[task]
 const failure=task===0?'miss':name+'-miss'
 section.id=name
 section.hidden=task!==0
 section.setAttribute('aria-label',root.querySelectorAll('.robot-tabs button span')[task].textContent)
 if(task){
  fail.poster=failure+'.jpg';fail.src=failure+'.mp4'
  demo.poster=name+'.jpg';demo.src=name+'.mp4'
 }
 $('.platform').textContent=robot
 $('.taskText').textContent=description
 $('.why').textContent=['The stem slips out.','The tape stays on the platform.','The cap stays on and the bottle falls.'][task]
 $('.what').textContent=['The stem enters the bottle.','The tape goes in and the drawer closes.','The gripper lifts the cap clear.'][task]
 $('.peak').textContent=values[2]+'%'
 renderRounds($('.rounds'),name)
 const pair=[fail,demo]
 // Cloned videos may lose the parser-set muted state, and only muted clips may autoplay.
 pair.forEach(v=>{v.muted=v.defaultMuted=true})
 const rateButtons=all('.speed button')
 function rate(i){
  press(rateButtons,i)
  pair.forEach(v=>v.defaultPlaybackRate=v.playbackRate=i+1)
 }
 // One loop per *pair*. A shorter take holds its last frame at native
 // speed while the other finishes. Never give either take its own loop.
 const comparison=$('.robot-pair')
 let pairVisible=false,pairHeld=low
 function both(){
  $('.switch').textContent=pair.every(v=>v.paused)?'Play both':'Pause both'
 }
 function updatePair(){
  if(section.hidden||!pairVisible||pairHeld||!available()){
   pair.forEach(v=>v.pause())
  }else{
   if(pair.every(v=>v.ended))pair.forEach(v=>v.currentTime=0)
   pair.forEach(v=>{if(v.paused&&!v.ended)play(v)})
  }
  both()
 }
 function holdPair(){pairHeld=true;updatePair()}
 // On a phone both controls can still be visible below the two stacked
 // takes. Bring both back into view when a reader explicitly presses Play.
 function revealPair(){
  const {top,height}=comparison.getBoundingClientRect()
  if(top<0&&height<innerHeight)window.scrollBy({top:top-16,behavior:'instant'})
  else if(!visible(comparison))comparison.scrollIntoView({block:'center',behavior:'instant'})
 }
 for(const v of pair){
  v.onended=updatePair
  // Native play and pause controls should keep the comparison together too.
  v.onpause=()=>{
   if(v.paused&&!v.ended&&!v.seeking&&v.readyState&&!section.hidden&&pairVisible&&available())holdPair()
   else both()
  }
  v.onplay=()=>{
   if(!v.paused&&!section.hidden&&pairVisible&&available()){pairHeld=false;updatePair()}
  }
 }
 $('.frame-study').addEventListener('freeze-pair',holdPair)
 $('.sync').onclick=()=>{
  revealPair()
  pairHeld=false
  pair.forEach(v=>v.currentTime=0)
  updatePair()
 }
 $('.switch').onclick=()=>{
  pairHeld=pair.some(v=>!v.paused)
  if(!pairHeld)revealPair()
  updatePair()
 }
 rateButtons.forEach((b,i)=>b.onclick=()=>rate(i))
 rate(1);both()
 new IntersectionObserver(entries=>{
  const e=entries[entries.length-1]
  if(!e.isIntersecting)pairVisible=false
  else if(e.intersectionRatio>=.18)pairVisible=true
  updatePair()
 },{threshold:[0,.18]}).observe(comparison)
  return {update:updatePair,hold:holdPair,clips:pair}
}
const original=$('.attempt'), blank=original.cloneNode(true)
const pairs=trials.map((_,task)=>{
 const section=task?blank.cloneNode(true):original
 if(task)original.parentElement.append(section)
 return setupPair(section,task)
})
;
const tabButtons=[...root.querySelectorAll('.robot-tabs button')]
const articles=[...root.querySelectorAll('.attempt')]
// Pin only when the entire comparison fits. Otherwise all tasks stay in flow.
const reel=root.parentElement
const wide=matchMedia('(min-width:1024px) and (min-height:710px) and (prefers-reduced-motion:no-preference)')
let pinned=false,current=-1
const inset=76
const travel=()=>Math.max(1,reel.offsetHeight-root.offsetHeight)
// Scrolling down fast never skips a task: once the stage has locked in place, each task stays up for DWELL ms before
// the next one replaces it. Scrolling back up, a tab, or arriving from elsewhere shows the right one at once.
const DWELL=1100
let since=0,engaged=false,away=true,timer=0
function selectTask(i){
  if(i===current)return
  current=i
  since=performance.now()
  press(tabButtons,i)
  articles.forEach((section,j)=>section.hidden=pinned&&j!==i)
  pairs.forEach(pair=>pair.update())
}
function followTasks(){
  const {top,bottom}=reel.getBoundingClientRect()
  if(pinned){
    const p=(inset-top)/travel(),now=performance.now()
    const want=Math.max(0,Math.min(articles.length-1,Math.floor(p*articles.length)))
    const out=top>innerHeight||bottom<0
    if(p>0&&!out&&!engaged)since=now
    engaged=p>0&&!out
    if(out||away||!engaged||want<=current){away=out;selectTask(want);return}
    const left=since+DWELL-now
    clearTimeout(timer)
    if(left>0){timer=setTimeout(followTasks,left+10);return}
    selectTask(current+1)
    if(want>current)timer=setTimeout(followTasks,DWELL+10)
  }else{
    let i=0
    while(i+1<articles.length&&articles[i+1].getBoundingClientRect().top<innerHeight*.43)i++
    selectTask(i)
  }
}
function layoutTasks(){
  pinned=wide.matches
  reel.classList.toggle('pinned',pinned)
  current=-1
  away=true
  followTasks()
  if(pinned&&root.scrollHeight>root.clientHeight+1){
    pinned=false
    reel.classList.remove('pinned')
    current=-1
    followTasks()
  }
}
tabButtons.forEach((button,i)=>{
  button.setAttribute('aria-controls',articles[i].id)
  button.addEventListener('click',()=>{
    if(pinned){
      const start=scrollY+reel.getBoundingClientRect().top-inset
      scrollTo({top:start+travel()*(i+.5)/articles.length,behavior:'instant'})
      selectTask(i)
    }else articles[i].scrollIntoView({behavior:low?'instant':'smooth'})
  })
})
addEventListener('scroll',followTasks,{passive:true})
addEventListener('resize',layoutTasks)
wide.addEventListener('change',layoutTasks)
document.fonts.ready.then(layoutTasks)
layoutTasks()
// In the pinned layout the other tasks are display:none, so the observer in site.js never wakes their clips.
// Buffer the open task first, then the others one at a time, so a tab opens on clips that can already play.
function bufferTasks(){
  if(!pinned||navigator.connection?.saveData)return
  const ready=v=>v.readyState>=4||v.error
  const order=[...pairs.slice(Math.max(0,current)),...pairs.slice(0,Math.max(0,current))]
  const next=order.find(p=>!p.clips.every(ready))
  if(!next)return
  next.clips.forEach(v=>{
    if(ready(v))return
    if(!v.dataset.queued){
      v.dataset.queued=1
      v.addEventListener('canplaythrough',bufferTasks)
      v.addEventListener('error',bufferTasks)
    }
    v.preload='auto'
  })
}
new IntersectionObserver((es,io)=>{
  if(es.some(e=>e.isIntersecting)){io.disconnect();bufferTasks()}
},{rootMargin:'100% 0px'}).observe(reel)
document.addEventListener('visibilitychange',()=>pairs.forEach(p=>p.update()));
(() => {
  'use strict'
  root.querySelectorAll(".attempt").forEach((section,task)=>{
  const el = s => section.querySelector(s)
  // Separate timestamps refer to actual observed phases of each attempt.
  // The clips have different lengths. No playback warping or inferred labels.
  const studies=[
    [['Grasp',3.60,7.65],['Lift',6.71,9.06],['Placement',8.70,17.84]],
    [['Reach',2.82,2.92],['Lift',5.27,5.32],['Stow',7.61,13.03]],
    [['Grip',5.93,7.21],['Twist',7.47,9.11],['Removal',10.94,10.76]]
  ]
  const actions=[...section.querySelectorAll('.moments button')]
  const films=[el('.failure'),el('.demo')]
  // Normalized pivots and zoom factors. The flower success pivots preserve
  // the same close-ups after restoring the top 82 pixels of the camera image.
  const crops=[
    [[[53,38,1.72],[72.05,68.37,1.6432]],[[52,37,1.56],[66.53,50.92,1.4768]],[[29,65,1.23],[61.94,82.98,1.6952]]],
    [[[45,65,1.42],[49,68,1.44]],[[43,53,1.38],[50,51,1.46]],[[37,48,1.38],[51,55,1.37]]],
    [[[51,28,1.68],[50,33,1.65]],[[51,31,1.5],[49,35,1.67]],[[49,66,1.03],[51,32,1.77]]]
  ]
  // A common phase coordinate, not a shared playback clock. Each half spans
  // two observed anchors. 300 stops cover the longest interval (8.78s at 30fps).
  const study=el('.frame-study'), rail=el('.moments'), times=el('.framepoint')
  const scrub=document.createElement('input')
  Object.assign(scrub,{type:'range',min:0,max:600,step:1,value:0,className:'phaseSeek',id:'phase-'+section.id})
  rail.prepend(scrub)
  times.setAttribute('for',scrub.id)
  times.setAttribute('aria-live','off')
  const clocks=films.map(()=>times.appendChild(document.createElement('span')))
  let focus=-1, match=null
  function readout(){
    clocks.forEach((clock,j)=>{
      const time=match ? match[j] : films[j].currentTime
      clock.textContent=!match && films[j].ended ? 'Held' : time.toFixed(2)+'s'
    })
  }
  function seek(zoom=-1){
    const phase=Number(scrub.value)/300, i=Math.min(1,Math.floor(phase))
    const data=studies[task]
    match=films.map((_,j)=>data[i][j+1]+(phase-i)*(data[i+1][j+1]-data[i][j+1]))
    focus=zoom
    study.dispatchEvent(new Event('freeze-pair'))
    films.forEach((v,j)=>v.currentTime=match[j])
    refresh()
  }
  function refresh(){
    const data=studies[task]
    // Moving between anchors needs the entire frame. Only the named stops
    // have measured fingertip/object locations for a close-up.
    films.forEach((v,j)=>{
      const [x,y,z]=focus<0?[50,50,1]:crops[task][focus][j]
      // Translate around a fixed center so unzooming on play never jumps.
      v.style.transform=focus<0 ? 'none' : `translate(${(x-50)*(1-z)}%,${(y-50)*(1-z)}%) scale(${z})`
    })
    actions.forEach((b,i)=>{
      b.textContent=data[i][0]
      b.setAttribute('aria-pressed',i===focus)
      b.title=i===focus ? 'Show full frames' : 'Freeze and zoom'
    })
    study.classList.toggle('matched',!!match)
    el('.frame-study>span').textContent=match ? 'Aligned by phase' : 'Drag to align by phase'
    rail.style.setProperty('--phase',match ? scrub.value/6+'%' : '0%')
    scrub.setAttribute('aria-label','Align frames by action phase')
    scrub.title='Drag to compare frames. Playback follows each clip’s own timing.'
    readout()
    const label='Failure '+clocks[0].textContent+', success '+clocks[1].textContent
    times.setAttribute('aria-label','Failure and success clip times')
    scrub.setAttribute('aria-valuetext',match ? label : 'Drag to align by phase')
  }
  scrub.oninput=()=>seek()
  // At an unchanged endpoint a click alone won't fire an input event.
  scrub.onclick=()=>{if(!match || focus>=0)seek()}
  actions.forEach((b,i)=>b.addEventListener('click',()=>{
    if(focus===i){clear();return}
    scrub.value=i*300
    seek(i)
    const panel=el('.compare')
    if(panel.offsetHeight+20<=window.innerHeight)panel.scrollIntoView({block:'nearest'})
  }))
  function clear(){match=null;focus=-1;scrub.value=0;refresh()}
  films.forEach((v,j)=>{
    // Keep native controls as a no-script fallback only. A completed
    // shorter take must remain unobscured until the shared loop restarts.
    v.controls=false
    v.setAttribute('aria-label',section.getAttribute('aria-label')+(j?' success':' failure'))
    v.addEventListener('ended',readout)
    v.addEventListener('click',()=>{if(match)clear();else el('.switch').click()})
    v.addEventListener('play',()=>{if(match && !v.paused)clear()})
    v.addEventListener('timeupdate',()=>{if(!match)readout()})
    v.addEventListener('seeked',()=>{
      if(match && !v.seeking && Math.abs(v.currentTime-match[j])>.07)clear()
    })
  })
  refresh()
  })
})()
;
})();
