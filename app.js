/* Merged Hour Clock PWA — presets 1000 & 9999, per‑preset achievement */
(function(){
  const $ = (id)=>document.getElementById(id);
  const display=$('display'), startBtn=$('startBtn'), stopBtn=$('stopBtn'),
        resetBtn=$('resetBtn'), modeSel=$('mode'), baselineInp=$('baseline'),
        applyBtn=$('applyBtn'), statusEl=$('status'), progressEl=$('progress'),
        achv=$('achv'), clearStarBtn=$('clearStarBtn'),
        preset1000=$('preset1000'), preset9999=$('preset9999');

  const STORAGE_KEY='megaClockStateV4_merged';
  const defaultState = {
    startValueHours: 1000,
    direction: 'down',
    accumulatedSec: 0,
    running: false,
    startEpochMs: null,
    achievements: {}  // map baselineHours -> true
  };

  function loadState(){
    try{
      const raw=localStorage.getItem(STORAGE_KEY);
      if(!raw) return {...defaultState};
      const d=JSON.parse(raw);
      return {...defaultState, ...d, achievements: d.achievements || {} };
    }catch(e){
      return {...defaultState};
    }
  }
  let state = loadState();

  function save(){ try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }catch(e){} }

  function getElapsedSec(){
    let s = state.accumulatedSec || 0;
    if(state.running && state.startEpochMs){
      s += Math.max(0, (Date.now()-state.startEpochMs)/1000);
    }
    return Math.max(0, s);
  }

  function fmtHMS(totalSeconds){
    totalSeconds = Math.round(totalSeconds);
    const h = Math.floor(totalSeconds/3600);
    const m = Math.floor((totalSeconds%3600)/60);
    const s = totalSeconds%60;
    const pad = (n,l=2)=>n.toString().padStart(l,'0');
    return `${pad(h,4)}:${pad(m,2)}:${pad(s,2)}`;
  }

  function computeDisplaySeconds(){
    const base = (Number(state.startValueHours)||0) * 3600;
    const elapsed = getElapsedSec();
    if(state.direction==='up') return base + elapsed;
    return Math.max(0, base - elapsed);
  }

  function clamp01(x){ return Math.max(0, Math.min(1, x)); }
  function colorForRatio(r){
    // r = remaining / baseline; 1 => red, 0 => green
    r = clamp01(r);
    const hue = 120 * (1 - r);
    return `hsl(${hue}, 90%, 55%)`;
  }

  function hasAchievementForCurrentBaseline(){
    const key = String(Number(state.startValueHours)||0);
    return !!state.achievements[key];
  }
  function setAchievementForCurrentBaseline(v){
    const key = String(Number(state.startValueHours)||0);
    if(v){ state.achievements[key] = true; } else { delete state.achievements[key]; }
    save();
  }
  function updateAchievementVisibility(){
    if(hasAchievementForCurrentBaseline()){
      achv.classList.add('show');
    } else {
      achv.classList.remove('show');
    }
  }

  function render(){
    const baseH = Number(state.startValueHours)||0;
    const elapsed = getElapsedSec();
    const dispSec = computeDisplaySeconds();
    display.textContent = fmtHMS(dispSec);

    // Color + progress logic
    if(state.direction==='down' && baseH > 0){
      const remainingH = Math.max(0, baseH - elapsed/3600);
      const ratio = clamp01(remainingH / baseH);
      const col = colorForRatio(ratio);
      display.style.color = col;
      display.style.textShadow =
        `0 0 6px ${col.replace('hsl','hsla').replace(')',',0.75)')},
         0 0 18px ${col.replace('hsl','hsla').replace(')',',0.35)')},
         0 0 36px ${col.replace('hsl','hsla').replace(')',',0.15)')}`;
      progressEl.style.width = `${(1-ratio)*100}%`;

      // Achievement check: when we hit 0:00:00 for the first time in Down mode (per baseline)
      if(!hasAchievementForCurrentBaseline() && dispSec <= 0){
        setAchievementForCurrentBaseline(true);
        updateAchievementVisibility();
        if(navigator.vibrate) { try { navigator.vibrate(90); } catch(e){} }
      }
    } else {
      const col = 'hsl(190, 90%, 60%)';
      display.style.color = col;
      display.style.textShadow =
        `0 0 6px hsla(190,90%,60%,.75),
         0 0 18px hsla(190,90%,60%,.35),
         0 0 36px hsla(190,90%,60%,.15)`;
      const overH = Math.max(0, (elapsed/3600));
      const pct = Math.min(100, (overH % 1) * 100);
      progressEl.style.width = `${pct}%`;
    }

    startBtn.disabled = state.running;
    stopBtn.disabled = !state.running;
    modeSel.value = state.direction;
    baselineInp.value = baseH;
    const elapsedH = elapsed/3600;
    statusEl.textContent = `${state.running?'Running':'Stopped'} | Mode: ${state.direction} | Baseline: ${baseH} h | Elapsed: ${elapsedH.toFixed(4)} h`;

    updateAchievementVisibility();
  }

  // Controls
  startBtn.addEventListener('click', ()=>{
    if(!state.running){
      state.running=true;
      state.startEpochMs = Date.now();
      save(); render();
    }
  });
  stopBtn.addEventListener('click', ()=>{
    if(state.running){
      const now=Date.now();
      state.accumulatedSec += Math.max(0, (now - (state.startEpochMs||now))/1000);
      state.running=false;
      state.startEpochMs=null;
      save(); render();
    }
  });
  resetBtn.addEventListener('click', ()=>{
    if(confirm('Reset elapsed time back to 0 (keeps mode & baseline)?')){
      state.accumulatedSec=0;
      state.startEpochMs= state.running ? Date.now() : null;
      save(); render();
    }
  });
  modeSel.addEventListener('change', ()=>{
    state.direction = modeSel.value;
    save(); render();
  });
  applyBtn.addEventListener('click', ()=>{
    let v = Number(baselineInp.value);
    if(!Number.isFinite(v) || v<0){
      alert('Enter a non‑negative number of hours.');
      return;
    }
    state.startValueHours = v;
    save(); render();
  });
  clearStarBtn.addEventListener('click', ()=>{
    setAchievementForCurrentBaseline(false);
    render();
  });
  preset1000.addEventListener('click', ()=>{
    state.startValueHours = 1000;
    save(); render();
  });
  preset9999.addEventListener('click', ()=>{
    state.startValueHours = 9999;
    save(); render();
  });

  // Loop
  setInterval(()=>{ render(); save(); }, 1000);
  render();
})();