const sharp=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES+'/sharp');
const fs=require('fs');
const dir='public/assets';
(async()=>{
 const photo=await sharp('scripts/assets/port-photo.png').resize(720,180,{fit:'cover',position:'centre'}).png().toBuffer();
 for(const theme of ['blue','charcoal','port']){
  const bg=theme==='charcoal'?'#33363b':'#1d48ef';let image;
  if(theme==='port')image=`<image href="data:image/png;base64,${photo.toString('base64')}" width="720" height="180"/><rect width="720" height="180" fill="url(#fade)"/>`;
  else{
   const original=theme==='blue'?'pattern-blue.svg':'pattern-grey.svg';
   const pattern=await sharp('scripts/assets/'+original).resize({width:540}).extract({left:0,top:120,width:540,height:180}).ensureAlpha().linear([1,1,1,theme==='blue'?7:3],[0,0,0,0]).png().toBuffer();
   const background=await sharp({create:{width:720,height:180,channels:4,background:bg}}).composite([{input:pattern,left:180,top:0,blend:theme==='blue'?'screen':'over'}]).png().toBuffer();
   image=`<image href="data:image/png;base64,${background.toString('base64')}" width="720" height="180"/>`;
  }
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="720" height="180"><defs><linearGradient id="fade"><stop offset="0" stop-color="#1d48ef"/><stop offset=".38" stop-color="#1d48ef" stop-opacity=".98"/><stop offset="1" stop-color="#1d48ef" stop-opacity=".08"/></linearGradient></defs><rect width="720" height="180" fill="${bg}"/>${image}<text x="34" y="82" fill="#fff" font-family="Eudoxus Sans,Arial,sans-serif" font-size="42" letter-spacing="-1">Assess. Assure. Advise.</text><text x="35" y="122" fill="#d7ddf7" font-family="Akkurat Pro,Akkurat,Arial,sans-serif" font-size="24">Trusted OHS Compliance Advisors.</text></svg>`;
  fs.writeFileSync(`${dir}/${theme}-source.svg`,svg);await sharp(Buffer.from(svg)).png({palette:true}).toFile(`${dir}/${theme}.png`);
  console.log(theme,fs.statSync(`${dir}/${theme}.png`).size+' bytes');
 }
})();
