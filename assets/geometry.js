(() => {
  'use strict';
  const markup=()=>`<section class="study-tool" data-geometry="surface" id="surface-lab">
    <p class="folio-kicker">3D / SURFACE</p><h2>把一张网格弯成山谷</h2>
    <p>先把振幅调到零，再转动视角。平面上的每个点都保留原来的横纵坐标，只有高度随半径变化。</p>
    <canvas width="960" height="460" aria-label="三维径向波面，可通过下方滑块改变形状和视角"></canvas>
    <div class="geo-knobs"><label>振幅<input type="range" min="0" max="100" value="65"></label>
    <label>波纹密度<input type="range" min="1" max="8" value="4"></label>
    <label>观察角度<input type="range" min="-180" max="180" value="32"></label></div>
    <p class="folio-hint" role="status"></p><a class="folio-link" href="#/lab">继续做路径规划实验 ↗</a></section>`;
  const binary=()=>`<section class="study-tool" data-geometry="binary"><p class="folio-kicker">TRY / LOWER BOUND</p>
    <h2>第一个不小于目标的数在哪里？</h2><p>试试目标值4和19，观察重复值与数组末尾。浅色格子表示还要查找的区间，金色格子表示中点。</p>
    <div class="search-cells"></div><div class="folio-actions"><label>目标值 <input type="range" min="0" max="20" value="4"><output></output></label>
    <button type="button">下一步</button><button type="button">重置</button></div><p role="status"></p></section>`;
  function search(host,signal){
    const values=[1,2,4,4,4,6,8,9,11,15,16,18];
    const input=host.querySelector('input'),[next,reset]=host.querySelectorAll('button');
    let left,right;
    function draw(){
      const mid=Math.floor((left+right)/2),done=left===right;
      host.querySelector('output').textContent=input.value;
      host.querySelector('.search-cells').innerHTML=values.map((v,i)=>`<span class="${i===mid?'mid':i>=left&&i<right?'range':''}"><small>${i}</small>${v}</span>`).join('');
      host.querySelector('[role=status]').textContent=done?(left===values.length?'返回数组长度12，所有元素都小于目标。':'下标为'+left+'，对应值为'+values[left]+'。'):
        `区间 [${left}, ${right})，中点下标${mid}。${values[mid]}${values[mid]<+input.value?'小于目标，排除中点及左侧。':'不小于目标，把右边界移到中点。'}`;
      next.disabled=done;
    }
    const begin=()=>{left=0;right=values.length;draw();};
    input.addEventListener('input',begin,{signal});reset.addEventListener('click',begin,{signal});
    next.addEventListener('click',()=>{const m=Math.floor((left+right)/2);if(values[m]<+input.value)left=m+1;else right=m;draw();},{signal});
    begin();
  }
  async function mount(host,signal){
    if(host.dataset.geometry==='binary')return search(host,signal);
    const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d');
    if(!ctx)return;
    const inputs=[...host.querySelectorAll('input')];
    let three;
    function draw(){
      const [amp,freq,angle]=inputs.map(el=>Number(el.value));
      const theta=angle*Math.PI/180,cos=Math.cos(theta),sin=Math.sin(theta);
      const color=getComputedStyle(host).getPropertyValue('--accent').trim();
      const camera=three&&new three.PerspectiveCamera(43,960/460,.1,100);
      if(camera){camera.position.set(4*sin,2.6,4*cos);camera.lookAt(0,0,0);camera.updateMatrixWorld();}
      const v=three&&new three.Vector3();
      ctx.clearRect(0,0,960,460);
      // Sample the same surface with or without module loading (local file fallback).
      function project(x,z){
        const r=Math.hypot(x,z),y=amp/150*Math.cos(freq*r)*Math.exp(-.82*r*r);
        if(camera){v.set(x,y,z).project(camera);return [480*(1+v.x),230*(1-v.y)];}
        const depth=x*sin+z*cos;
        const scale=584/(4.77-.839*depth-.545*y);
        return [480+(x*cos-z*sin)*scale,230+(.545*depth-.839*y)*scale];
      }
      for(let axis=0;axis<2;axis++)for(let i=-24;i<=24;i++){
        ctx.beginPath();
        for(let j=-48;j<=48;j++){
          const a=i/17,b=j/34;
          ctx.lineTo(...(axis?project(a,b):project(b,a)));
        }
        ctx.lineWidth=i===0?3:1.45;ctx.strokeStyle=i===0?'#c78a42':color;
        ctx.globalAlpha=i===0?1:.63;ctx.stroke();
      }
      ctx.globalAlpha=1;
      host.querySelector('[role=status]').textContent=(three?'Three.js透视投影':'透视投影')+' · 振幅 '+amp+'% · 密度 '+freq+' · 视角 '+angle+'°';
    }
    host.addEventListener('input',draw,{signal});
    const watcher=new MutationObserver(draw);
    watcher.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    signal.addEventListener('abort',()=>watcher.disconnect(),{once:true});
    draw();
    if(location.protocol==='file:')return;
    try{three=await import('./vendor/three/three.module.min.js');if(!signal.aborted)draw();}catch{/* The inline projection remains usable offline. */}
  }
  window.GeometryLab={markup,binary,mount};
})();
