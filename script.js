const header=document.getElementById('header');
const menuToggle=document.getElementById('menuToggle');
const mainNav=document.getElementById('mainNav');

if(header){
  let scrollTick=false;
  window.addEventListener('scroll',()=>{
    if(scrollTick)return;
    scrollTick=true;
    window.requestAnimationFrame(()=>{
      header.classList.toggle('scrolled',window.scrollY>35);
      scrollTick=false;
    });
  },{passive:true});
}
if(menuToggle&&mainNav){
  const closeMenu=()=>{
    mainNav.classList.remove('open');
    menuToggle.setAttribute('aria-expanded','false');
  };
  menuToggle.addEventListener('click',()=>{
    const open=mainNav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded',String(open));
  });
  mainNav.querySelectorAll('a').forEach(a=>a.addEventListener('click',closeMenu));
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&mainNav.classList.contains('open')){
      closeMenu();
      menuToggle.focus();
    }
  });
}

const slides=[...document.querySelectorAll('.hero-slide')];
const dots=[...document.querySelectorAll('.dot')];
if(slides.length&&dots.length){
  let current=Math.max(0,slides.findIndex(s=>s.classList.contains('active')));
  let auto=null;
  const hero=document.querySelector('.hero');
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function showSlide(n){
    current=(n+slides.length)%slides.length;
    slides.forEach((slide,index)=>slide.classList.toggle('active',index===current));
    dots.forEach((dot,index)=>{
      dot.classList.toggle('active',index===current);
      dot.setAttribute('aria-current',index===current?'true':'false');
    });
  }
  function stopAuto(){
    if(auto!==null){window.clearInterval(auto);auto=null;}
  }
  function startAuto(){
    stopAuto();
    if(reduceMotion||document.hidden)return;
    auto=window.setInterval(()=>showSlide(current+1),6500);
  }
  function restartAuto(){startAuto();}
  document.querySelector('.hero-arrow.prev')?.addEventListener('click',()=>{
    showSlide(current-1);restartAuto();
  });
  document.querySelector('.hero-arrow.next')?.addEventListener('click',()=>{
    showSlide(current+1);restartAuto();
  });
  dots.forEach((dot,index)=>dot.addEventListener('click',()=>{
    showSlide(index);restartAuto();
  }));
  hero?.addEventListener('mouseenter',stopAuto);
  hero?.addEventListener('mouseleave',startAuto);
  hero?.addEventListener('focusin',stopAuto);
  hero?.addEventListener('focusout',startAuto);
  document.addEventListener('visibilitychange',()=>document.hidden?stopAuto():startAuto());
  showSlide(current);
  startAuto();
}
const year=document.getElementById('year');
if(year)year.textContent=new Date().getFullYear();
const enquiryForm=document.getElementById('enquiryForm');
if(enquiryForm){
  enquiryForm.addEventListener('submit',e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    const msg=['Hello Grace Photography! I would like to enquire about a photoshoot/event.',`Name: ${data.get('name')}`,`Phone: ${data.get('phone')}`,`Event / Wedding Date: ${data.get('event_date')||'Not specified'}`,`Message: ${data.get('message')||'—'}`].join('\\n');
    window.open('https://wa.me/919841484476?text='+encodeURIComponent(msg),'_blank','noopener');
  });
}


// Asset placeholders: remove failed image requests and activate video files on click.
document.querySelectorAll('img[data-asset-fallback]').forEach(img=>{
  img.addEventListener('error',()=>img.remove(),{once:true});
});
document.querySelectorAll('.cinematic-video-frame[data-video-src]').forEach(frame=>{
  const activate=()=>{
    if(frame.classList.contains('is-playing')) return;
    const video=document.createElement('video');
    video.className='cinematic-video-player';
    video.controls=true;
    video.playsInline=true;
    video.preload='metadata';
    const poster=frame.dataset.videoPoster;
    if(poster) video.poster=poster;
    const source=document.createElement('source');
    source.src=frame.dataset.videoSrc;
    source.type='video/mp4';
    video.appendChild(source);
    video.appendChild(document.createTextNode('Your browser does not support video playback.'));
    frame.classList.add('is-playing');
    frame.appendChild(video);
    video.play().catch(()=>{});
  };
  frame.addEventListener('click',activate);
  frame.addEventListener('keydown',event=>{
    if(event.key==='Enter'||event.key===' '){event.preventDefault();activate();}
  });
});

// YouTube cinematic films: open in an on-page modal and stop playback when closed.
const youtubeModal=document.getElementById('youtubeVideoModal');
const youtubeModalFrame=document.getElementById('youtubeVideoModalFrame');
let lastVideoFocus=null;
const closeYouTubeModal=()=>{
  if(!youtubeModal||!youtubeModalFrame)return;
  youtubeModal.classList.remove('is-open');
  youtubeModal.setAttribute('aria-hidden','true');
  youtubeModalFrame.replaceChildren();
  document.body.classList.remove('video-modal-open');
  if(lastVideoFocus&&typeof lastVideoFocus.focus==='function')lastVideoFocus.focus({preventScroll:true});
};
const openYouTubeModal=frame=>{
  const videoId=frame.dataset.youtubeId;
  if(!videoId||!youtubeModal||!youtubeModalFrame)return;
  lastVideoFocus=frame;
  const player=document.createElement('iframe');
  player.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(videoId)+'?autoplay=1&rel=0&modestbranding=1';
  player.title=frame.dataset.videoTitle||'Grace Photography cinematic video';
  player.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  player.referrerPolicy='strict-origin-when-cross-origin';
  player.allowFullscreen=true;
  youtubeModalFrame.replaceChildren(player);
  youtubeModal.classList.add('is-open');
  youtubeModal.setAttribute('aria-hidden','false');
  document.body.classList.add('video-modal-open');
  youtubeModal.querySelector('.youtube-video-modal-close')?.focus();
};
async function applyVideoManifest(){
  try{
    const response=await fetch('assets/video-manifest.json?updated='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw new Error('Video settings are not available');
    const data=await response.json();
    (data.videos||[]).forEach((video,index)=>{
      const frame=document.querySelector('.cinematic-video-frame[data-video-key="'+video.key+'"]');
      if(!frame)return;
      frame.dataset.youtubeId=video.youtubeId;
      frame.dataset.videoTitle=video.title;
      frame.setAttribute('aria-label','Play '+video.title);
      const thumbnail=frame.querySelector('.cinematic-video-thumbnail');
      if(thumbnail){
        thumbnail.src='https://img.youtube.com/vi/'+encodeURIComponent(video.youtubeId)+'/hqdefault.jpg';
        thumbnail.alt=video.title+' — Grace Photography video thumbnail';
      }
      const card=frame.closest('.cinematic-video-card');
      const category=(video.category==='traditional'?'TRADITIONAL':'CINEMATIC')+' VIDEO';
      const caption=card?.querySelector('.cinematic-video-caption b');
      const captionLabel=card?.querySelector('.cinematic-video-caption span');
      const frameLabel=frame.querySelector('.cinematic-frame-label');
      if(caption)caption.textContent=video.title;
      if(captionLabel)captionLabel.textContent=String(index+1).padStart(2,'0')+' / '+category;
      if(frameLabel)frameLabel.textContent='FILM '+String(index+1).padStart(2,'0')+' · '+category;
    });
  }catch(error){
    // Existing video IDs in the page remain as a safe fallback.
  }
}
async function bindYouTubeVideoFrames(){
  const videoFrames=document.querySelectorAll('.cinematic-video-frame[data-youtube-id]');
  if(!videoFrames.length)return;
  await applyVideoManifest();
  document.querySelectorAll('.cinematic-video-frame[data-youtube-id]').forEach(frame=>{
    const activate=()=>openYouTubeModal(frame);
    frame.addEventListener('click',activate);
    frame.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();activate();}
    });
  });
}
bindYouTubeVideoFrames();
if(youtubeModal){
  youtubeModal.querySelectorAll('[data-video-close]').forEach(control=>control.addEventListener('click',closeYouTubeModal));
  document.addEventListener('keydown',event=>{
    if(!youtubeModal.classList.contains('is-open'))return;
    if(event.key==='Escape'){closeYouTubeModal();return;}
    if(event.key==='Tab'){
      const focusable=[...youtubeModal.querySelectorAll('button:not([disabled]),iframe,[href],[tabindex]:not([tabindex="-1"])')]
        .filter(element=>element.getAttribute('aria-hidden')!=='true');
      if(!focusable.length)return;
      const first=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey&&document.activeElement===first){
        event.preventDefault();
        last.focus();
      }else if(!event.shiftKey&&document.activeElement===last){
        event.preventDefault();
        first.focus();
      }
    }
  });
}

// Responsive full-screen image viewer for portfolio and gallery photos on desktop and mobile.
(()=>{
  const imageSelector='main img:not(.cinematic-video-thumbnail):not(.cinematic-video-player)';
  const getPageImages=()=>[...document.querySelectorAll(imageSelector)].filter(img=>{
    if(!img.getAttribute('src')||img.closest('.cinematic-video-frame')) return false;
    if(img.closest('.youtube-video-modal')) return false;
    return true;
  });

  const viewer=document.createElement('div');
  viewer.className='mobile-photo-viewer';
  viewer.setAttribute('role','dialog');
  viewer.setAttribute('aria-modal','true');
  viewer.setAttribute('aria-label','Photo preview');
  viewer.setAttribute('aria-hidden','true');
  viewer.innerHTML='<button class="mobile-photo-viewer-close" type="button" aria-label="Close photo preview">×</button><button class="mobile-photo-viewer-arrow prev" type="button" aria-label="Previous photo">‹</button><div class="mobile-photo-viewer-stage"><img class="mobile-photo-viewer-image" alt=""></div><button class="mobile-photo-viewer-arrow next" type="button" aria-label="Next photo">›</button><div class="mobile-photo-viewer-footer"><span class="mobile-photo-viewer-caption"></span><span class="mobile-photo-viewer-count"></span></div>';
  document.body.appendChild(viewer);

  const preview=viewer.querySelector('.mobile-photo-viewer-image');
  const caption=viewer.querySelector('.mobile-photo-viewer-caption');
  const count=viewer.querySelector('.mobile-photo-viewer-count');
  const closeButton=viewer.querySelector('.mobile-photo-viewer-close');
  const previousButton=viewer.querySelector('.mobile-photo-viewer-arrow.prev');
  const nextButton=viewer.querySelector('.mobile-photo-viewer-arrow.next');
  let photos=[],activeIndex=0,lastFocused=null,touchStartX=0,touchStartY=0;

  const showPhoto=index=>{
    if(!photos.length) return;
    activeIndex=(index+photos.length)%photos.length;
    const source=photos[activeIndex];
    preview.src=source.currentSrc||source.src;
    preview.alt=source.alt||'Grace Photography portfolio photograph';
    caption.textContent=source.alt||'Grace Photography';
    count.textContent=(activeIndex+1)+' / '+photos.length;
    previousButton.disabled=photos.length<2;
    nextButton.disabled=photos.length<2;
    [1,-1].forEach(offset=>{
      const neighbour=photos[(activeIndex+offset+photos.length)%photos.length];
      if(neighbour&&neighbour.dataset.viewerPreloaded!=='true'){
        const preload=new Image();
        preload.src=neighbour.currentSrc||neighbour.src;
        neighbour.dataset.viewerPreloaded='true';
      }
    });
  };

  const openViewer=source=>{
    photos=getPageImages();
    activeIndex=photos.indexOf(source);
    if(activeIndex<0){
      const tile=source.closest('.collection-tile,.featured-gallery-card');
      const tileImage=tile?.querySelector('img:not(.cinematic-video-thumbnail)');
      if(!tileImage) return;
      photos=getPageImages();
      activeIndex=photos.indexOf(tileImage);
    }
    if(activeIndex<0||!photos.length) return;
    lastFocused=document.activeElement;
    showPhoto(activeIndex);
    viewer.classList.add('is-open');
    viewer.setAttribute('aria-hidden','false');
    document.body.classList.add('mobile-photo-viewer-open');
    closeButton.focus({preventScroll:true});
  };

  const closeViewer=()=>{
    if(!viewer.classList.contains('is-open')) return;
    viewer.classList.remove('is-open');
    viewer.setAttribute('aria-hidden','true');
    preview.removeAttribute('src');
    document.body.classList.remove('mobile-photo-viewer-open');
    if(lastFocused&&typeof lastFocused.focus==='function') lastFocused.focus({preventScroll:true});
  };

  document.addEventListener('click',event=>{
    if(viewer.contains(event.target)) return;
    const image=event.target.closest(imageSelector);
    const tile=event.target.closest('.collection-tile,.featured-gallery-card');
    const source=image||tile?.querySelector('img:not(.cinematic-video-thumbnail)');
    if(!source||source.closest('.cinematic-video-frame')||source.closest('.youtube-video-modal')) return;
    if(!source.getAttribute('src')) return;
    event.preventDefault();
    event.stopPropagation();
    openViewer(source);
  },true);


  // Modeling gallery tiles are keyboard-accessible; clicking any part of a tile
  // uses the same full-screen viewer as the other portfolio galleries.
  document.querySelectorAll('[data-photo-viewer]').forEach(tile=>{
    tile.addEventListener('keydown',event=>{
      if(event.key==='Enter'||event.key===' '){
        event.preventDefault();
        const photo=tile.querySelector('img:not(.cinematic-video-thumbnail)');
        if(photo) openViewer(photo);
      }
    });
  });

  closeButton.addEventListener('click',closeViewer);
  previousButton.addEventListener('click',()=>showPhoto(activeIndex-1));
  nextButton.addEventListener('click',()=>showPhoto(activeIndex+1));
  viewer.addEventListener('click',event=>{if(event.target===viewer) closeViewer();});
  document.addEventListener('keydown',event=>{
    if(!viewer.classList.contains('is-open')) return;
    if(event.key==='Escape') closeViewer();
    if(event.key==='ArrowLeft') showPhoto(activeIndex-1);
    if(event.key==='ArrowRight') showPhoto(activeIndex+1);
    if(event.key==='Tab'){
      const focusable=[closeButton,previousButton,nextButton].filter(button=>!button.disabled);
      const first=focusable[0],last=focusable[focusable.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    }
  });
  viewer.addEventListener('touchstart',event=>{
    if(!viewer.classList.contains('is-open')) return;
    touchStartX=event.changedTouches[0].clientX;
    touchStartY=event.changedTouches[0].clientY;
  },{passive:true});
  viewer.addEventListener('touchend',event=>{
    if(!viewer.classList.contains('is-open')) return;
    const deltaX=event.changedTouches[0].clientX-touchStartX;
    const deltaY=event.changedTouches[0].clientY-touchStartY;
    if(Math.abs(deltaX)>45&&Math.abs(deltaX)>Math.abs(deltaY)){
      showPhoto(activeIndex+(deltaX<0?1:-1));
    }
  },{passive:true});
})();
