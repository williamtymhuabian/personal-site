(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SitePolish=api.create({motion:matchMedia('(prefers-reduced-motion: reduce)'),finePointer:matchMedia('(hover: hover) and (pointer: fine)')});
})(globalThis,()=>{
  'use strict';
  const targets='.hero-copy,.page-header,.article-header,.post-card,.project-entry,.paper-card,.book-entry,.research-entry,.friend-card,.favorite-card,.award-mini,.journey-event,.kaiwu-record';
  const easing='cubic-bezier(0.22,1,0.36,1)';
  function readingProgress(scope,signal){
    const bar=scope.querySelector('.reading-progress');
    if(!bar)return;
    const text=scope.querySelector('.article-body');
    const toc=[...scope.querySelectorAll('[data-anchor]')];
    const headings=[...new Set(toc.map(btn=>document.getElementById(btn.dataset.anchor)).filter(Boolean))];
    let pending, current;
    function measure(){
      pending=null;
      const bounds=text.getBoundingClientRect();
      const top=innerWidth<=760?72:0;
      const distance=Math.max(1,bounds.height-innerHeight+top);
      const ratio=bounds.bottom<=innerHeight?1:Math.max(0,Math.min(1,(top-bounds.top)/distance));
      bar.style.transform='scaleX('+ratio+')';
      const atEnd=window.scrollY+innerHeight>=document.documentElement.scrollHeight-2;
      const active=atEnd?headings.at(-1):headings.filter(h=>h.getBoundingClientRect().top<=top+64).at(-1);
      if(active===current)return;
      current=active;
      for(const btn of toc){
        if(btn.dataset.anchor===active?.id){
          btn.setAttribute('aria-current','location');
          const sidebar=btn.closest('.article-aside');
          if(sidebar&&sidebar.clientHeight){
            const offset=btn.getBoundingClientRect().top-sidebar.getBoundingClientRect().top;
            if(offset<0||offset+btn.offsetHeight>sidebar.clientHeight)sidebar.scrollTop+=offset-sidebar.clientHeight/2;
          }
        }
        else btn.removeAttribute('aria-current');
      }
    }
    const queue=()=>{if(pending==null)pending=requestAnimationFrame(measure);};
    window.addEventListener('scroll',queue,{signal,passive:true});
    window.addEventListener('resize',queue,{signal});
    const resize=window.ResizeObserver?new ResizeObserver(queue):null;
    resize?.observe(text);
    signal.addEventListener('abort',()=>{resize?.disconnect();cancelAnimationFrame(pending);},{once:true});
    measure();
  }
  function previewSlides(scope,signal,motion,finePointer){
    for(const figure of scope.querySelectorAll('.project-preview')){
      const images=[...figure.querySelectorAll('img')];
      let index=0,timer;
      const stop=()=>clearInterval(timer);
      const show=next=>{
        index=(next+images.length)%images.length;
        images.forEach((image,i)=>image.hidden=i!==index);
        figure.querySelector('figcaption span').textContent=images[index].alt;
        figure.querySelector('small').textContent=(index+1)+' / '+images.length;
      };
      figure.querySelectorAll('button').forEach((button,i)=>button.addEventListener('click',()=>{
        stop();show(index+(i?1:-1));
      },{signal}));
      figure.addEventListener('pointerenter',event=>{
        stop();
        if(motion.matches||!finePointer.matches||event.pointerType==='touch')return;
        let count=0;
        timer=setInterval(()=>{
          if(document.hidden||document.body.classList.contains('scene-paused'))return stop();
          show(index+1);
          if(++count>=images.length-1)stop();
        },1900);
      },{signal});
      for(const event of ['pointerleave','focusin'])figure.addEventListener(event,stop,{signal});
      motion.addEventListener('change',stop,{signal});
      signal.addEventListener('abort',stop,{once:true});
    }
  }
  function create({motion,finePointer,createObserver=callback=>new IntersectionObserver(callback,{threshold:0.08}),canObserve=()=>typeof IntersectionObserver==='function',requestFrame=requestAnimationFrame,cancelFrame=cancelAnimationFrame}){
    let controller=null,observer=null,frame=null;
    const animations=new Set(),tilted=new Set();
    function stopMotion(){
      observer?.disconnect();observer=null;
      for(const animation of animations)animation.cancel();animations.clear();
      if(frame!==null)cancelFrame(frame);frame=null;
      for(const element of tilted){element.style.removeProperty('--tilt-x');element.style.removeProperty('--tilt-y');}tilted.clear();
    }
    function unmount(){controller?.abort();controller=null;stopMotion();}
    function mount(scope){
      unmount();controller=new AbortController();
      const {signal}=controller;
      if(scope.querySelector){
        readingProgress(scope,signal);
        previewSlides(scope,signal,motion,finePointer);
      }
      const changed=()=>{if(motion.matches||!finePointer.matches)stopMotion();};
      motion.addEventListener('change',changed,{signal});finePointer.addEventListener('change',changed,{signal});
      if(motion.matches)return;
      // Elements retain their normal visible styles. Only animate after entry;
      // unsupported APIs or a stalled observer can never hide content.
      if(canObserve()){
        const seen=new WeakSet();
        observer=createObserver(entries=>{
          if(signal.aborted||motion.matches)return;
          let order=0;
          for(const {target,isIntersecting} of entries){
            if(!isIntersecting||seen.has(target))continue;
            seen.add(target);observer?.unobserve(target);
            if(typeof target.animate!=='function')continue;
            try{
              const animation=target.animate([{opacity:0.55,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:600,delay:Math.min(order++*60,180),easing});
              animations.add(animation);const finish=()=>animations.delete(animation);
              animation.onfinish=finish;animation.oncancel=finish;
            }catch{/* Keep the already visible element when animation is unavailable. */}
          }
        });
        for(const element of [...scope.querySelectorAll(targets)].slice(0,48))observer.observe(element);
      }
      const items=[...scope.querySelectorAll('.compute-feature')];
      if(scope.querySelector)items.push(...scope.querySelectorAll('.home-honor-image,button.honor-image-open'));
      for(const element of items){
        element.addEventListener('pointermove',event=>{
          if(motion.matches||!finePointer.matches||event.pointerType==='touch')return;
          const bounds=element.getBoundingClientRect();if(!bounds.width||!bounds.height)return;
          const x=Math.max(-1,Math.min(1,(event.clientX-bounds.left)/bounds.width*2-1));
          const y=Math.max(-1,Math.min(1,(event.clientY-bounds.top)/bounds.height*2-1));
          if(frame!==null)cancelFrame(frame);
          frame=requestFrame(()=>{frame=null;if(signal.aborted||motion.matches||!finePointer.matches)return;
            element.style.setProperty('--tilt-x',(-y*2).toFixed(2)+'deg');element.style.setProperty('--tilt-y',(x*2).toFixed(2)+'deg');tilted.add(element);
          });
        },{signal,passive:true});
        element.addEventListener('pointerleave',()=>{if(frame!==null)cancelFrame(frame);frame=null;element.style.removeProperty('--tilt-x');element.style.removeProperty('--tilt-y');tilted.delete(element);},{signal});
      }
    }
    return {mount,unmount};
  }
  return {create};
});
