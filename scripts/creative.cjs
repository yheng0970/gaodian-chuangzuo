const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
module.exports=(C,b,c)=>{
 const n=Number(b.size||15.5),color=b.color||'#2c313a';if(!(n>=10&&n<=64)||!/^#[\da-f]{6}$/i.test(color))throw Error('字号或颜色不合法');
 if(b.kind==='album')return b.tracks.map((t,i)=>{
 const id=String(t.voiceId||'');if(!/^[\w-]{1,256}$/.test(id)||!t.title)throw Error('需授权微信语音 ID 和标题');
 const audioCode=`<mpvoice voice_encode_fileid="${id}" name="${esc(t.title)}"></mpvoice>`;
 let svg=C.musicCard.buildMusicCardSvg({audioCode,title:t.title,artist:t.artist,themeKey:t.themeKey,tapScope:'card',hint:'点击点播 · 再点暂停'});
 if(t.cover){if(!/^https:\/\/mmbiz\.qpic\.cn\/[\w./?&=%+-]+$/.test(t.cover))throw Error('使用已授权的微信图片地址');let end=svg.lastIndexOf('</svg>');svg=svg.slice(0,end)+`<image pointer-events="none" href="${esc(t.cover)}" x="30" y="28" width="100" height="100" preserveAspectRatio="xMidYMid slice"/>`+svg.slice(end)}
 return `<section style="margin:12px 0">${svg.replace(/<svg[^>]*>/,x=>x+`<animate attributeName="opacity" values="0.65;1" begin="${Math.min(i,5)*.14}s" dur=".4s" fill="freeze"/>`)}</section>`}).join('');
 const text=b.text||'';if(!text||text.length>200)throw Error('排版文字须为1–200字符');let out;
 if(b.kind==='layout'&&C.layoutComponents.LAYOUT_ITEMS.some(x=>x.key===b.key))out=C.layoutComponents.buildLayoutSnippet(b.key,text);
 if(b.kind==='keyword'&&C.templates.TEMPLATES.some(x=>x.key===b.key)){let w=b.word||'',a=text.indexOf(w);if(!w||a<0||w.length>12||/[<>&]/.test(w)||a!==text.lastIndexOf(w))throw Error('请选择唯一的短关键词');out=esc(text.slice(0,a))+C.templates.buildInlineTemplateSnippet(b.key,w,n,color).replace(/font-family="[^"]*"/g,'font-family="inherit"')+esc(text.slice(a+w.length))}
 if(!out)throw Error('未登记的创意组件');return `<section style="font-family:inherit;font-size:${n}px;color:${color};line-height:1.9;margin:0 0 18px;white-space:pre-wrap">${out}</section>`;
};