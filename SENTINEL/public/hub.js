const hubToast=document.getElementById('hub-toast');let hubTimer;
function announce(message){hubToast.textContent=message;hubToast.classList.add('show');clearTimeout(hubTimer);hubTimer=setTimeout(()=>hubToast.classList.remove('show'),2800)}
document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{const value=button.dataset.copy;try{await navigator.clipboard.writeText(value);announce(value+' copied')}catch{announce('Copy this colour: '+value)}}));
async function personaliseHub(){try{const response=await fetch('/api/session',{cache:'no-store'});if(response.status===401){location.replace('/login?next='+encodeURIComponent(location.pathname+location.search));return}if(!response.ok)return;const profile=await response.json();if(!profile.name)return;window.sentinelProfile=profile;document.querySelectorAll('[data-session-name]').forEach(el=>el.textContent='Hi, '+profile.name);document.querySelectorAll('[data-profile-name]').forEach(el=>el.textContent=profile.name);const welcome=document.getElementById('personal-welcome');if(welcome)welcome.textContent='WELCOME, '+profile.name.toLocaleUpperCase();document.dispatchEvent(new CustomEvent('hub:profile',{detail:{name:profile.name}}))}catch{}}
personaliseHub();

window.addEventListener('pageshow',event=>{if(event.persisted)personaliseHub()});
