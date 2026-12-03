const hubToast=document.getElementById('hub-toast');let hubTimer;
function announce(message){hubToast.textContent=message;hubToast.classList.add('show');clearTimeout(hubTimer);hubTimer=setTimeout(()=>hubToast.classList.remove('show'),2800)}
document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{const value=button.dataset.copy;try{await navigator.clipboard.writeText(value);announce(value+' copied')}catch{announce('Copy this colour: '+value)}}));
async function personaliseHub(){try{const response=await fetch('/api/session',{cache:'no-store'});if(response.status===401){location.replace('/login?next='+encodeURIComponent(location.pathname+location.search));return}if(!response.ok)return;const profile=await response.json();if(!profile.name)return;window.sentinelProfile=profile;document.querySelectorAll('[data-session-name]').forEach(el=>el.textContent='Hi, '+profile.name);document.querySelectorAll('[data-profile-name]').forEach(el=>el.textContent=profile.name);const welcome=document.getElementById('personal-welcome');if(welcome)welcome.textContent='WELCOME, '+profile.name.toLocaleUpperCase();document.dispatchEvent(new CustomEvent('hub:profile',{detail:{name:profile.name}}))}catch{}}
personaliseHub();

window.addEventListener('pageshow',event=>{if(event.persisted)personaliseHub()});
(function pageMotion(){
  const main=document.querySelector('.hub-main');
  if(!main||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  if(sessionStorage.getItem('hub-arrive')==='1'){
    sessionStorage.removeItem('hub-arrive');
    main.dataset.arrived='1';
    main.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:240,easing:'cubic-bezier(.16,1,.3,1)',fill:'both'});
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest('a');
    if(!link||(link.target&&link.target!=='_self')||link.hasAttribute('download'))return;
    let url;try{url=new URL(link.href,location.href)}catch{return}
    if(url.origin!==location.origin||!url.pathname.startsWith('/sentinel'))return;
    if(url.pathname===location.pathname&&url.search===location.search)return;
    event.preventDefault();
    sessionStorage.setItem('hub-arrive','1');
    const leaving=main.animate([{opacity:1},{opacity:0}],{duration:120,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
    const go=()=>{location.href=link.href};
    leaving.finished.then(go,go);
  });
})();
