/* Voice Studio · mục Video TikTok (Daluny Clothes)
   Dán kịch bản → tự đọc giọng ElevenLabs → ghép phụ đề + hiệu ứng → xuất MP4 dọc 9:16. */
{
const V=window.VS;const {$,esc,LS,api,ApiErr,toast,ask,msg,save,shareFile,hAdd,loadSub,fmtN,fmtT,pad,today}=V;
const W=1080,H=1920,FPS=30,SR=48000;
const SHOP='Daluny Clothes';
const FONT='"Noto Sans","Noto Sans Lao","Noto Sans Thai",system-ui,sans-serif';
const EMOJI='"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const STEPWORD={lo:'ຂັ້ນຕອນ',th:'ขั้นตอน',vi:'bước',en:'steps','':'ຂັ້ນຕອນ'};

/* ---------- helpers ---------- */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const eOut=p=>1-Math.pow(1-clamp(p),3);
const eBack=p=>{p=clamp(p);const c=1.9;return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2)};
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hash=str=>{let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
 h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return(h2>>>0).toString(36)+(h1>>>0).toString(36)};
const graphemes=s=>{try{return[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(s)].map(x=>x.segment)}catch(e){return Array.from(s)}};
const isEmoji=g=>/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g);
const fixShop=s=>(s||'').replace(/Daluny(?![\s\u00a0]*Clothes)/gi,SHOP);
let SEG=null;const words0=(s)=>{try{SEG=SEG||new Intl.Segmenter('lo',{granularity:'word'});return[...SEG.segment(s)].map(x=>x.segment)}catch(e){return s.split(/(\s+)/).filter(Boolean)}};
const words=s=>s.split(/(Daluny Clothes)/).filter(Boolean).flatMap(p=>p===SHOP?[p]:words0(p));
const roundRect=(c,x,y,w,h,r)=>{c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()};
const mkCanvas=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(w));c.height=Math.max(1,Math.ceil(h));return c};

/* ---------- IndexedDB (riêng cho video) ---------- */
let dbp=null;
function db(){if(dbp)return dbp;dbp=new Promise((res,rej)=>{let r;try{r=indexedDB.open('dv-video',1)}catch(e){return rej(e)}
 r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('kv');d.createObjectStore('tts')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});return dbp}
async function dget(st,k){try{const d=await db();return await new Promise(res=>{const q=d.transaction(st).objectStore(st).get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>res(undefined)})}catch(e){return undefined}}
async function dput(st,k,v){try{const d=await db();await new Promise(res=>{const tx=d.transaction(st,'readwrite');tx.objectStore(st).put(v,k);tx.oncomplete=tx.onerror=()=>res()})}catch(e){}}

/* ---------- định dạng kịch bản ---------- */
const KEYS={
 title:['tieu de','title','ten video'],intro:['mo dau','intro','loi mo dau'],
 step:['buoc','step','chu khoa','canh','scene'],say:['doc','say','voice','loi doc','noi'],
 emoji:['emoji','sticker','bieu tuong'],secs:['giay','seconds','secs','thoi gian'],
 outro:['ket','outro','end','loi ket'],tpl:['mau','template','kieu','mau video','theme'],
 voice:['giong','giong doc','voice id'],lang:['ngon ngu','language','lang'],
 cam:['goc','goc quay','goc may','camera','shot'],light:['anh sang','light','tone','mau sac']};
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/\s+/g,' ').trim();
function keyOf(label){const n=norm(label);for(const k in KEYS)if(KEYS[k].includes(n))return k;return null}
function parse(txt){
 const doc={title:'',intro:'',outro:'',tpl:'',voice:'',lang:'',emoji:'',steps:[]};let cur=null,last=null;
 const lines=(txt||'').replace(/\r/g,'').split('\n');
 const hasKeys=lines.some(l=>{const m=l.match(/^\s*([^:：]{1,20})[:：]/);return m&&keyOf(m[1])});
 if(!hasKeys){lines.map(l=>l.trim()).filter(Boolean).forEach(l=>doc.steps.push({kw:'',say:l,emoji:'',secs:0,cam:'',light:''}));return doc}
 for(const raw of lines){
  const m=raw.match(/^\s*([^:：]{1,20})[:：]\s*(.*)$/);const k=m&&keyOf(m[1]);
  if(!k){const t=raw.trim();if(t&&last){last.o[last.f]+=(last.o[last.f]?' ':'')+t}continue}
  const v=m[2].trim();
  if(k==='tpl'){doc.tpl=v;last=null}
  else if(k==='voice'){doc.voice=v;last=null}
  else if(k==='lang'){doc.lang=v;last=null}
  else if(k==='title'){doc.title=v;last={o:doc,f:'title'}}
  else if(k==='intro'){doc.intro=v;last={o:doc,f:'intro'}}
  else if(k==='outro'){doc.outro=v;last={o:doc,f:'outro'}}
  else if(k==='emoji'&&!cur){doc.emoji=v;last=null}
  else if(k==='step'){cur={kw:v,say:'',emoji:'',secs:0,cam:'',light:''};doc.steps.push(cur);last={o:cur,f:'kw'}}
  else{if(!cur){cur={kw:'',say:'',emoji:'',secs:0,cam:'',light:''};doc.steps.push(cur)}
   if(k==='say'){cur.say=(cur.say?cur.say+' ':'')+v;last={o:cur,f:'say'}}
   else if(k==='emoji'){cur.emoji=v;last=null}
   else if(k==='cam'){cur.cam=v;last=null}
   else if(k==='light'){cur.light=v;last=null}
   else if(k==='secs'){cur.secs=Math.max(0,Math.min(30,parseFloat(v.replace(',','.'))||0));last=null}}
 }
 for(const k of['title','intro','outro'])doc[k]=fixShop(doc[k]);
 doc.steps.forEach(s=>{s.kw=fixShop(s.kw);s.say=fixShop(s.say)});
 return doc;
}
/* ---------- mẫu (template) ---------- */
const THEMES=[
 {id:'daluny',name:'Tím lấp lánh',sub:'Kiểu Daluny Clothes · hướng dẫn',keys:['tim','daluny','purple','mac dinh'],
  bg:['#1b0536','#3f0b6e','#6d22b0'],g1:'255,92,200',g2:'120,90,255',base:'27,5,54',bok:'#e9c8ff',dot:'#fff',
  part:'star',pc:'#fff',move:'twinkle',acc:'#FFE14D',accGlow:'255,205,30',stroke:'#4a0d6b',title:'#fff',titleGlow:'214,140,255',
  subHi:'#FFE14D',subStroke:'#14061f',subGlow:'255,210,40',tagFg:'#FFE14D',tagBg:'rgba(24,6,44,.72)',tagBorder:'rgba(255,225,77,.9)',
  shopFg:'#fff',shopBg:'#8E2A3B',shopBorder:'rgba(255,255,255,.85)',cardGlow:'255,120,230',boxFill:'rgba(255,255,255,.08)',
  emo:['✨','💜','🛍️','⭐','👗','💫','🎀','🌟'],heart:'💜',
  sample:`TIÊU ĐỀ: ວິທີສັ່ງເສື້ອ
MỞ ĐẦU: ສະບາຍດີ! ມາເບິ່ງວິທີສັ່ງເສື້ອນຳ Daluny Clothes ເດີ
BƯỚC: ເລືອກແບບ
ĐỌC: ເລືອກແບບເສື້ອທີ່ *ມັກ* ຈາກໜ້າເພຈ
EMOJI: 👗✨
BƯỚC: ສົ່ງຮູບມາ
ĐỌC: ແຄັບຮູບແລ້ວ *ສົ່ງ* ມາທາງແຊັດ
EMOJI: 📸💬
BƯỚC: ບອກໄຊສ໌
ĐỌC: ບອກ *ໄຊສ໌* ແລະ ສີ ທີ່ຕ້ອງການ
EMOJI: 📏🎀
KẾT: ຂອບໃຈທີ່ເລືອກ Daluny Clothes`},
 {id:'cine',name:'Truyện phim',sub:'Kiểu kênh Joke & Mind · đoán kết',keys:['truyen phim','phim','cine','joke','joke & mind','joke mind','doan ket','truyen'],
  layout:'cine',brand:'',file:'truyen-phim',lang:'th',swText:'ภาค 1',swStroke:'#6b4210',
  bg:['#07060b','#1b1420','#4a2c1c'],g1:'255,170,90',g2:'70,90,170',base:'8,6,12',bok:'#ffcf8a',dot:'#ffe2b0',
  part:'star',pc:'#ffd89a',move:'twinkle',acc:'#FFD75E',accGlow:'255,180,70',stroke:'#141016',title:'#fff',titleGlow:'255,170,80',
  subHi:'#FFD75E',subStroke:'#141016',subGlow:'0,0,0',tagFg:'#fff',tagBg:'rgba(0,0,0,.6)',tagBorder:'',
  shopFg:'#fff',shopBg:'#2a2030',shopBorder:'',cardGlow:'255,170,90',boxFill:'rgba(255,255,255,.06)',
  emo:['📦','🗺️','🔦','🌙','👀','🕯️','✨','❓'],heart:'👇',
  sample:`MẪU: truyện phim
GIỌNG: Kanchit
NGÔN NGỮ: th
TIÊU ĐỀ: กล่องปริศนาหน้าบ้าน
CẢNH: Buổi sáng, hộp quà trước cửa nhà
GÓC: rộng
ĐỌC: เช้าวันหนึ่ง โจ๊กเจอกล่องใบหนึ่งวางอยู่หน้าบ้าน
EMOJI: 📦
CẢNH: Cận mặt Joke ngạc nhiên
GÓC: cận
ĐỌC: บนกล่องเขียนว่า *ห้ามเปิดก่อนเที่ยงคืน*
EMOJI: 😮
CẢNH: Mind chạy tới ghé tai nghe
GÓC: lia phải
ĐỌC: มายด์วิ่งมาดู แล้วได้ยินเสียงอะไรบางอย่างในกล่อง
EMOJI: 👂
CẢNH: Đêm, hai bạn ngồi canh hộp
GÓC: thấp
ÁNH SÁNG: đêm
ĐỌC: คืนนั้น ทั้งสองคนนั่งเฝ้ากล่องจนถึงเที่ยงคืน
EMOJI: 🌙
CẢNH: Cận nắp hộp hé mở, có ánh sáng lọt ra
GÓC: đẩy vào
ÁNH SÁNG: đêm
ĐỌC: แล้วฝากล่องก็ค่อยๆ *ขยับ*...
EMOJI: ✨
KẾT: *ในกล่องมีอะไร?* คอมเมนต์ทายกันเลย เฉลยในภาค 2`},
 {id:'kids',name:'Thiếu nhi',sub:'Kiểu kênh LaughToon Vanbux',keys:['thieu nhi','laughtoon','tre em','tre con','kids','hoat hinh'],
  brand:'LaughToon Vanbux',outroPre:'ຕິດຕາມ',introBox:false,file:'laughtoon',
  bg:['#0f8cff','#3cc3ff','#a6efff'],g1:'255,255,255',g2:'255,230,90',base:'8,60,130',bok:'#ffffff',dot:'#ffffff',
  part:'bubble',pc:'#ffffff',move:'up',acc:'#FFE01B',accGlow:'255,160,0',stroke:'#0d3b8c',title:'#fff',titleGlow:'0,70,190',
  subHi:'#FFE01B',subStroke:'#0b2f73',subGlow:'0,50,150',tagFg:'#0d3b8c',tagBg:'#FFE01B',tagBorder:'#fff',
  shopFg:'#fff',shopBg:'#E53935',shopBorder:'#fff',cardGlow:'255,255,255',boxFill:'rgba(255,255,255,.18)',
  emo:['⭐','🎈','🌈','😄','🎉','🍭','☀️','🐣'],heart:'🎈',
  sample:`MẪU: thiếu nhi
TIÊU ĐỀ: ມາຮຽນສີກັນ!
MỞ ĐẦU: ສະບາຍດີເດັກນ້ອຍ! ມື້ນີ້ມາຮຽນສີກັນເດີ
EMOJI: 🎨🌈
BƯỚC: ສີແດງ
ĐỌC: ໝາກແອັບເປິ້ນ ສີ *ແດງ*
EMOJI: 🍎❤️
BƯỚC: ສີເຫຼືອງ
ĐỌC: ກ້ວຍ ສີ *ເຫຼືອງ*
EMOJI: 🍌⭐
BƯỚC: ສີຂຽວ
ĐỌC: ໃບໄມ້ ສີ *ຂຽວ*
EMOJI: 🍃🐸
BƯỚC: ສີຟ້າ
ĐỌC: ທ້ອງຟ້າ ສີ *ຟ້າ*
EMOJI: ☁️🐳
KẾT: ເກັ່ງຫຼາຍ! ຕິດຕາມ LaughToon Vanbux ເດີ`},
 {id:'hong',name:'Hồng ngọt',sub:'Hàng mới về · trái tim bay',keys:['hong','pink','hang moi','new'],
  bg:['#ffd3e6','#ff9fc8','#f06aa6'],g1:'255,255,255',g2:'255,120,190',base:'120,20,70',bok:'#ffffff',dot:'#fff',
  part:'heart',pc:'#ffffff',move:'up',acc:'#ffffff',accGlow:'255,70,150',stroke:'#c2185b',title:'#fff',titleGlow:'255,90,160',
  subHi:'#FFE14D',subStroke:'#5a0c32',subGlow:'255,90,160',tagFg:'#c2185b',tagBg:'rgba(255,255,255,.92)',tagBorder:'rgba(194,24,91,.9)',
  shopFg:'#fff',shopBg:'#c2185b',shopBorder:'rgba(255,255,255,.9)',cardGlow:'255,60,140',boxFill:'rgba(255,255,255,.22)',
  emo:['💕','🌸','✨','🎀','💗','👗','🛍️','🌷'],heart:'💗',
  sample:`MẪU: hồng
TIÊU ĐỀ: ເສື້ອໃໝ່ມາແລ້ວ!
MỞ ĐẦU: ມາເບິ່ງເສື້ອສູດແບບໃໝ່ຂອງ Daluny Clothes ເດີ
BƯỚC: ສີຊົມພູ
ĐỌC: ແບບທຳອິດ ສີ *ຊົມພູ* ຫວານໆ ໃສ່ໄປເຮັດວຽກກໍງາມ
EMOJI: 🌸💕
BƯỚC: ສີຂາວ
ĐỌC: ແບບທີສອງ ສີ *ຂາວ* ໃສ່ງ່າຍ ເຂົ້າກັບທຸກຊຸດ
EMOJI: 🤍✨
BƯỚC: ສີດຳ
ĐỌC: ແບບທີສາມ ສີ *ດຳ* ເບິ່ງສະຫງ່າ
EMOJI: 🖤👗
KẾT: ສົນໃຈທັກມາຫາ Daluny Clothes ໄດ້ເລີຍ`},
 {id:'vang',name:'Đen vàng',sub:'Khuyến mãi · kim tuyến rơi',keys:['vang','den vang','gold','sale','khuyen mai'],
  bg:['#060606','#17120a','#2e2210'],g1:'255,190,60',g2:'255,140,40',base:'8,6,2',bok:'#f7d98a',dot:'#ffe9a8',
  part:'confetti',pc:'#F7C948',move:'down',acc:'#F7C948',accGlow:'255,190,40',stroke:'#2b1d00',title:'#fff',titleGlow:'255,200,80',
  subHi:'#F7C948',subStroke:'#000',subGlow:'255,190,40',tagFg:'#F7C948',tagBg:'rgba(0,0,0,.78)',tagBorder:'rgba(247,201,72,.95)',
  shopFg:'#1a1200',shopBg:'#F7C948',shopBorder:'rgba(255,255,255,.7)',cardGlow:'255,190,60',boxFill:'rgba(255,215,120,.08)',
  emo:['🔥','🏷️','💰','⭐','🛍️','💥','✨','👑'],heart:'🛍️',
  sample:`MẪU: đen vàng
TIÊU ĐỀ: ໂປຣພິເສດ!
MỞ ĐẦU: Daluny Clothes ມີໂປຣດີໆ 3 ຢ່າງ ມາເບິ່ງເລີຍ
BƯỚC: ຫຼຸດລາຄາ
ĐỌC: ເສື້ອສູດຫຼາຍແບບ *ຫຼຸດລາຄາ* ພິເສດ
EMOJI: 🔥🏷️
BƯỚC: ຂອງແຖມ
ĐỌC: ສັ່ງວັນນີ້ ມີ *ຂອງແຖມ* ນຳ
EMOJI: 🎁✨
BƯỚC: ມີຈຳນວນຈຳກັດ
ĐỌC: ຂອງມີ *ຈຳນວນຈຳກັດ* ຮີບສັ່ງເດີ
EMOJI: ⏰💥
KẾT: ທັກມາສັ່ງນຳ Daluny Clothes ເລີຍ`},
 {id:'mint',name:'Xanh mint',sub:'Phối đồ · bong bóng',keys:['mint','xanh','phoi do','green'],
  bg:['#05302d','#0c5a54','#1c9c8a'],g1:'130,255,225',g2:'255,240,150',base:'3,36,33',bok:'#c9fff2',dot:'#eafffa',
  part:'bubble',pc:'#e6fffa',move:'up',acc:'#FFF27A',accGlow:'255,235,90',stroke:'#063b36',title:'#fff',titleGlow:'120,255,220',
  subHi:'#FFF27A',subStroke:'#03211f',subGlow:'255,235,90',tagFg:'#FFF27A',tagBg:'rgba(3,33,31,.75)',tagBorder:'rgba(255,242,122,.9)',
  shopFg:'#063b36',shopBg:'#ffffff',shopBorder:'rgba(255,242,122,.9)',cardGlow:'120,255,220',boxFill:'rgba(255,255,255,.08)',
  emo:['👗','👖','👠','✨','🌿','👜','💚','🧥'],heart:'💚',
  sample:`MẪU: xanh mint
TIÊU ĐỀ: ໃສ່ເສື້ອສູດໃຫ້ງາມ
MỞ ĐẦU: 3 ວິທີໃສ່ເສື້ອສູດຈາກ Daluny Clothes
BƯỚC: ກັບໂສ້ງຢີນ
ĐỌC: ໃສ່ກັບ *ໂສ້ງຢີນ* ເບິ່ງທັນສະໄໝ
EMOJI: 👖✨
BƯỚC: ກັບກະໂປ່ງ
ĐỌC: ໃສ່ກັບ *ກະໂປ່ງ* ເບິ່ງອ່ອນຫວານ
EMOJI: 👗🌸
BƯỚC: ກັບເກີບສົ້ນສູງ
ĐỌC: ໃສ່ກັບ *ເກີບສົ້ນສູງ* ເບິ່ງສະຫງ່າ
EMOJI: 👠💫
KẾT: ເລືອກເສື້ອສູດງາມໆໄດ້ທີ່ Daluny Clothes`}
];
THEMES.forEach(t=>{for(const [k,v] of Object.entries({layout:'steps',brand:SHOP,file:'daluny-clothes',introBox:true,outroPre:'',lang:'',swText:'1/3'}))if(t[k]==null)t[k]=v});
const rgba=(rgb,a)=>'rgba('+rgb+','+a+')';
let T=THEMES[0];
const themeById=id=>THEMES.find(t=>t.id===id)||THEMES[0];
const themeByWord=w=>{const n=norm(w||'');if(!n)return null;return THEMES.find(t=>t.id===n||t.keys.includes(n))||THEMES.find(t=>t.keys.some(k=>n.includes(k)))||null};
function useTheme(th){if(T===th)return;T=th;BG=null}


/* ---------- trạng thái ---------- */
const P=Object.assign({script:'',tpl:'daluny',frame:'card',pop:true,musicVol:0.15,safe:true},LS.get('vd',{}));
let MEDIA={};   // stepIdx -> {blob,type,name}
let MUSIC=null; // {blob,name}
let DOC=null,TL=null,OUT=null,busy=false,stopReq=false;
const saveP=()=>LS.set('vd',P);
(async()=>{const m=await dget('kv','media');if(m)MEDIA=m;const mu=await dget('kv','music');if(mu)MUSIC=mu;renderSteps();renderMusic()})();
const saveMedia=()=>dput('kv','media',MEDIA);

/* ---------- giao diện ---------- */
$('#vdText').value=P.script||'';
$('#vdFrame').value=P.frame;$('#vdPop').checked=P.pop;$('#vdSafe').checked=P.safe;$('#vdVol').value=P.musicVol;
$('#vdText').oninput=()=>{P.script=$('#vdText').value;saveP();clearTimeout(V._pt);V._pt=setTimeout(renderSteps,400)};
$('#vdFrame').onchange=()=>{P.frame=$('#vdFrame').value;saveP();redraw()};
$('#vdPop').onchange=()=>{P.pop=$('#vdPop').checked;saveP();OUT=null};
$('#vdSafe').onchange=()=>{P.safe=$('#vdSafe').checked;saveP();$('#vdSafeBox').hidden=!P.safe};
$('#vdSafeBox').hidden=!P.safe;
$('#vdVol').oninput=()=>{P.musicVol=+$('#vdVol').value;saveP();$('#vdVolV').textContent=Math.round(P.musicVol*100)+'%';OUT=null};
$('#vdVolV').textContent=Math.round(P.musicVol*100)+'%';
const curTheme=()=>{const d=parse($('#vdText').value);return (d.tpl&&themeByWord(d.tpl))||themeById(P.tpl)};
const isSample=txt=>{const n=(txt||'').trim();return !n||THEMES.some(t=>t.sample.trim()===n)};
function renderTpls(){
 const cur=curTheme().id;
 $('#vdTpls').innerHTML=THEMES.map(t=>`<button type="button" class="tpl${t.id===cur?' on':''}" data-tpl="${t.id}" aria-pressed="${t.id===cur}">
  <span class="sw" style="background:radial-gradient(circle at 80% 20%,${rgba(t.g1,.5)},transparent 55%),linear-gradient(160deg,${t.bg[0]},${t.bg[1]} 50%,${t.bg[2]})">
   <b style="color:${t.acc};-webkit-text-stroke:2px ${t.swStroke||t.stroke};text-shadow:0 0 10px ${rgba(t.accGlow,.9)}">${esc(t.swText)}</b><i>${t.emo[0]}${t.emo[1]}</i></span>
  <span class="nm">${esc(t.name)}</span><small>${esc(t.sub)}</small></button>`).join('');
}
async function pickTpl(id){
 const th=themeById(id);P.tpl=id;
 let txt=$('#vdText').value;
 if(isSample(txt)){txt=th.sample}
 else{
  const lines=txt.replace(/\r/g,'').split('\n');const i=lines.findIndex(l=>{const m=l.match(/^\s*([^:：]{1,20})[:：]/);return m&&keyOf(m[1])==='tpl'});
  if(i>=0)lines[i]='MẪU: '+th.name.toLowerCase();txt=lines.join('\n');
  if(await ask('Đã đổi sang mẫu '+th.name+'. Thay luôn kịch bản đang có bằng kịch bản mẫu của mẫu này? Bấm Hủy để giữ kịch bản của bạn.'))txt=th.sample;
 }
 $('#vdText').value=txt;P.script=txt;saveP();renderSteps();
}
$('#vdTpls').onclick=e=>{const b=e.target.closest('[data-tpl]');if(b)pickTpl(b.dataset.tpl)};
$('#vdSample').onclick=async()=>{const th=curTheme();if(!isSample($('#vdText').value)&&!(await ask('Thay nội dung đang có bằng kịch bản mẫu của mẫu '+th.name+'?')))return;$('#vdText').value=th.sample;P.script=th.sample;saveP();renderSteps()};

function syncVoice(){
 const src=$('#voice');$('#vdVoice').innerHTML=src.innerHTML;$('#vdVoice').value=src.value;
 const m=V.curModel(),l=$('#lang').value;
 let h='Mô hình: '+(m?(m.name||m.model_id):'—')+' · Ngôn ngữ: '+($('#lang').selectedOptions[0]?.text||'')+' (đổi ở mục Đọc).';
 if(l==='lo'&&m&&m.languages&&!V.supportsLang(m,'lo'))h+=' Mô hình này không đọc được tiếng Lào, hãy chọn Eleven v4 ở mục Đọc.';
 $('#vdModel').textContent=h;
}
$('#vdVoice').onchange=()=>{$('#voice').value=$('#vdVoice').value;V.saveSel()};

function renderSteps(){
 DOC=parse($('#vdText').value);const d=DOC;renderTpls();const th=curTheme();
 if(!d.steps.length&&!d.intro&&!d.outro){$('#vdSteps').innerHTML='';$('#vdSum').textContent='';return}
 const chars=[d.intro,d.outro,...d.steps.map(s=>s.say)].join('').replace(/\*/g,'').length;
 const unit=th.layout==='cine'?' cảnh':' bước',lg=langOf(d.lang)||th.lang;
 $('#vdSum').textContent=d.steps.length+unit+(d.intro?' · có mở đầu':'')+(d.outro?' · có lời kết':'')+' · khoảng '+fmtN(chars)+' ký tự giọng đọc'+(d.voice?' · giọng '+d.voice:'')+(lg?' · đọc tiếng '+({th:'Thái',lo:'Lào',vi:'Việt',en:'Anh'}[lg]):'');
 $('#vdSteps').innerHTML=d.steps.map((s,i)=>{const m=MEDIA[i];
  return `<div class="it"><div class="vthumb" data-th="${i}" style="background:linear-gradient(135deg,${th.bg[1]},${th.bg[2]})">${m?(m.type.startsWith('video')?'🎬':'🖼️'):(graphemes(s.emoji).find(isEmoji)||th.emo[i%th.emo.length])}</div>
  <div class="tx"><b>${i+1}/${d.steps.length} · ${esc(s.kw||(th.layout==='cine'?'(cảnh '+(i+1)+')':'(không có chữ khóa)'))}${s.cam?' · góc '+esc(s.cam):''}${s.light?' · '+esc(s.light):''}</b><small>${esc(s.say.replace(/\*/g,'').replace(/\[[^\]]*\]\s*/g,'')||'(không đọc, '+(s.secs||2.5)+' giây)')}</small></div>
  <div class="acts"><label class="ic s vpick" aria-label="Thêm ảnh hoặc clip cho bước ${i+1}"><input type="file" accept="image/*,video/*" data-mi="${i}" hidden>${m?'Đổi':'Ảnh/clip'}</label>${m?`<button class="ic s" data-mx="${i}" aria-label="Bỏ ảnh bước ${i+1}">${V.ICON.del}</button>`:''}</div></div>`}).join('');
}
$('#vdSteps').onchange=async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;const i=+e.target.dataset.mi;
 MEDIA[i]={blob:f,type:f.type||(/\.(mov|mp4|m4v|webm)$/i.test(f.name)?'video/mp4':'image/jpeg'),name:f.name};await saveMedia();OUT=null;renderSteps();toast('Đã thêm cho bước '+(i+1))};
$('#vdSteps').onclick=async e=>{const b=e.target.closest('button');if(!b||b.dataset.mx==null)return;delete MEDIA[+b.dataset.mx];await saveMedia();OUT=null;renderSteps()};
function renderMusic(){$('#vdMusicN').textContent=MUSIC?MUSIC.name:'Không có';$('#vdMusicX').hidden=!MUSIC}
$('#vdMusic').onchange=async e=>{const f=e.target.files[0];if(!f)return;MUSIC={blob:f,name:f.name};await dput('kv','music',MUSIC);OUT=null;renderMusic()};
$('#vdMusicX').onclick=async()=>{MUSIC=null;await dput('kv','music',null);OUT=null;renderMusic()};

/* ---------- giọng đọc có mốc thời gian ---------- */
function prepSay(raw){
 let sent='',hi=[],open=-1;
 for(const ch of raw){if(ch==='*'){if(open<0)open=sent.length;else{if(sent.length>open)hi.push([open,sent.length]);open=-1}continue}sent+=ch}
 sent=sent.replace(/\s+/g,' ').trim();
 return {sent,hi};
}
const LANGW={th:['th','thai','thai lan','tieng thai'],lo:['lo','lao','tieng lao'],vi:['vi','viet','tieng viet','vietnam'],en:['en','anh','english','tieng anh']};
const langOf=w=>{const n=norm(w||'');if(!n)return '';for(const k in LANGW)if(LANGW[k].includes(n))return k;return ''};
const VOICE_ALIAS={kanchit:{id:'xY9TV38T8KLJAnno65DT',name:'Kanchit'}};
function resolveVoice(w){
 const raw=(w||'').trim();if(!raw)return null;const n=norm(raw);const vs=(V.S&&V.S.voices)||[];
 let v=vs.find(x=>x.voice_id===raw)||vs.find(x=>norm(x.name||'')===n)||vs.find(x=>norm(x.name||'').startsWith(n))||vs.find(x=>norm(x.name||'').includes(n));
 if(v)return {id:v.voice_id,name:v.name};
 const a=Object.keys(VOICE_ALIAS).find(k=>n.includes(k));if(a)return VOICE_ALIAS[a];
 if(/^[A-Za-z0-9]{16,32}$/.test(raw))return {id:raw,name:raw};
 throw new ApiErr('Không tìm thấy giọng "'+esc(raw)+'" trong danh sách giọng của bạn. Sửa dòng GIỌNG, hoặc xóa dòng đó để dùng giọng đang chọn.');
}
function b64blob(b64){const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:'audio/mpeg'})}
async function voiceFor(text,prev,next,label,vo){
 const vid=(vo&&vo.id)||$('#voice').value;if(!vid)throw new ApiErr('Chưa có giọng. Nhập khóa API rồi chọn giọng.');
 const m=V.curModel();const body={text,model_id:$('#model').value,voice_settings:V.voiceSettings()};
 const l=vo&&vo.lang?vo.lang:$('#lang').value;if(l&&m&&Array.isArray(m.languages)&&V.supportsLang(m,l)&&!/multilingual_v2/.test(m.model_id))body.language_code=l;
 if(prev)body.previous_text=prev;if(next)body.next_text=next;
 const fmt=$('#fmt').value;const key=hash(JSON.stringify([vid,body,fmt]));
 const hit=await dget('tts',key);if(hit&&hit.blob)return hit;
 let blob,align=null;
 try{
  const r=await api('/v1/text-to-speech/'+encodeURIComponent(vid)+'/with-timestamps?output_format='+encodeURIComponent(fmt),{method:'POST',json:body});
  blob=b64blob(r.audio_base64);align=r.alignment||r.normalized_alignment||null;
 }catch(e){
  if(e instanceof ApiErr&&/khóa API|hết ký tự|Không kết nối|quyền|bận/.test(e.message))throw e;
  try{const r=await api('/v1/text-to-speech/'+encodeURIComponent(vid)+'?output_format='+encodeURIComponent(fmt),{method:'POST',json:body,raw:true,headers:{Accept:'audio/mpeg'}});
   blob=new Blob([await r.blob()],{type:'audio/mpeg'});if(!blob.size)throw new ApiErr('ElevenLabs trả về file rỗng. Thử lại.')}
  catch(e2){
   if(vo&&vo.id&&vo.id!==$('#voice').value&&/404|not.?found|voice/i.test(e2.message+' '+e.message))
    throw new ApiErr('Giọng "'+esc(vo.name)+'" chưa có trong tài khoản của bạn. Vào mục Giọng, phần Thư viện giọng cộng đồng, tìm "'+esc(vo.name)+'" và bấm Thêm, rồi bấm Tạo video lại.');
   throw e2}
 }
 const o={blob,align,text};await dput('tts',key,o);
 hAdd({t:Date.now(),text,voiceId:vid,voiceName:((vo&&vo.id&&vo.name)||$('#voice').selectedOptions[0]?.text||'')+' · video '+label,model:$('#model').value,blob,dur:0,file:'video_'+label+'.mp3'});
 return o;
}

/* ---------- phụ đề ---------- */
const SUBPX=74,SUBW=880;
let MC=null;const mctx=()=>MC||(MC=mkCanvas(8,8).getContext('2d'));
const measure=(t,px,wt=800)=>{const c=mctx();c.font=wt+' '+px+'px '+FONT;return c.measureText(t).width};
function buildChunks(raw,kw,dur,align,o){
 o=o||{px:SUBPX,w:SUBW,lines:2};
 const {sent,hi}=prepSay(raw);
 const addHi=w=>{if(!w)return;let i=0;while((i=sent.indexOf(w,i))>=0){hi.push([i,i+w.length]);i+=w.length}};
 addHi(kw&&kw.length>1?kw:'');addHi(SHOP);
 // visible chars (bỏ [thẻ cảm xúc])
 let vis='',offs=[];
 for(let i=0;i<sent.length;i++){if(sent[i]==='['){const j=sent.indexOf(']',i);if(j>0){i=j;continue}}vis+=sent[i];offs.push(i)}
 // gộp khoảng trắng thừa sau khi bỏ thẻ
 let v2='',o2=[];for(let i=0;i<vis.length;i++){if(/\s/.test(vis[i])&&(!v2||/\s$/.test(v2)))continue;v2+=vis[i];o2.push(offs[i])}
 while(/\s$/.test(v2)){v2=v2.slice(0,-1);o2.pop()}
 vis=v2;offs=o2;if(!vis)return {chunks:[],sent};
 const isHi=si=>hi.some(([a,b])=>si>=a&&si<b);
 // cụm theo khoảng trắng / dấu câu
 const phr=[];const re=/[^\s]+\s*/g;let m;while((m=re.exec(vis)))phr.push([m.index,m.index+m[0].length]);
 const lim=o.w*o.lines*0.94;const pieces=[];
 for(const [a,b] of phr){
  if(measure(vis.slice(a,b),o.px)<=lim){pieces.push([a,b]);continue}
  let s=a,acc='';for(const w of words(vis.slice(a,b))){if(acc&&measure(acc+w,o.px)>lim){pieces.push([s,s+acc.length]);s+=acc.length;acc=''}acc+=w}
  if(acc)pieces.push([s,s+acc.length]);
 }
 const chunks=[];let ca=-1,cb=-1;
 const flush=()=>{if(ca<0)return;let b=cb;while(b>ca&&/\s/.test(vis[b-1]))b--;chunks.push({a:ca,b});ca=-1};
 for(const [a,b] of pieces){
  if(ca>=0&&measure(vis.slice(ca,b),o.px)>lim)flush();
  if(ca<0)ca=a;cb=b;
  if(/[.!?。！？…]\s*$/.test(vis.slice(a,b))&&measure(vis.slice(ca,cb),o.px)>o.w*0.6)flush();
 }
 flush();
 // mốc thời gian
 let starts=null,ends=null,map=null;
 if(align&&Array.isArray(align.characters)&&align.characters.join('')===sent){
  map=[];align.characters.forEach((c,k)=>{for(let q=0;q<c.length;q++)map.push(k)});
  starts=align.character_start_times_seconds;ends=align.character_end_times_seconds;
 }
 const total=vis.length;
 chunks.forEach((c,k)=>{
  if(map){const s0=offs[c.a],s1=offs[c.b-1];c.t0=starts[map[s0]]??0;c.t1=ends[map[s1]]??dur}
  else{c.t0=dur*c.a/total;c.t1=dur*c.b/total}
  const runs=[];let cur=null;
  for(let i=c.a;i<c.b;i++){const h=isHi(offs[i]);if(!cur||cur.hi!==h){cur={hi:h,text:''};runs.push(cur)}cur.text+=vis[i]}
  c.runs=runs;c.text=vis.slice(c.a,c.b);
 });
 for(let k=0;k<chunks.length;k++){chunks[k].t0=k?Math.max(chunks[k].t0,chunks[k-1].t0+0.05):0}
 return {chunks,sent};
}

/* ---------- sprite chữ ---------- */
function layoutRuns(runs,px,maxW,wt){
 const toks=[];runs.forEach(r=>words(r.text).forEach(w=>toks.push({t:w,hi:r.hi})));
 const lines=[[]];let w=0;
 for(const tk of toks){const tw=measure(tk.t,px,wt);
  if(w+tw>maxW&&lines[lines.length-1].length&&!/^\s+$/.test(tk.t)){
   const L=lines[lines.length-1];let k=-1;for(let j=L.length-1;j>0;j--)if(/^\s+$/.test(L[j].t)){k=j;break}
   let carry=[];if(k>0){const rest=L.slice(k+1);const rw=rest.reduce((x,y)=>x+y.w,0);if(rw+tw<=maxW&&rw<maxW*.6){carry=rest;L.length=k}}
   lines.push(carry);w=carry.reduce((x,y)=>x+y.w,0)}
  if(!lines[lines.length-1].length&&/^\s+$/.test(tk.t))continue;
  lines[lines.length-1].push({...tk,w:tw});w+=tw}
 lines.forEach(l=>{while(l.length&&/^\s+$/.test(l[l.length-1].t))l.pop()});
 return lines.filter(l=>l.length);
}
function textSprite(runs,o){
 let px=o.px;let lines=layoutRuns(runs,px,o.maxW,o.wt);
 while((lines.length>o.maxLines)&&px>o.minPx){px-=4;lines=layoutRuns(runs,px,o.maxW,o.wt)}
 const lh=px*(o.lh||1.28),pd=(o.glow||0)+(o.sw||0)+12;
 const lw=lines.map(l=>l.reduce((a,t)=>a+t.w,0));const w=Math.max(...lw,1)+pd*2,h=lines.length*lh+pd*2;
 const c=mkCanvas(w,h),x=c.getContext('2d');x.font=o.wt+' '+px+'px '+FONT;x.textBaseline='middle';x.lineJoin='round';x.miterLimit=2;
 const pass=(mode)=>lines.forEach((l,li)=>{let cx=(w-lw[li])/2;const cy=pd+lh*(li+.5);
  for(const t of l){
   if(mode==='s'){x.strokeStyle=o.stroke;x.lineWidth=o.sw*2;x.strokeText(t.t,cx,cy)}
   else if(mode==='g'){if(t.hi||o.glowAll){x.shadowColor=o.glowColor;x.shadowBlur=o.glow;x.fillStyle=t.hi?o.hiColor:o.color;x.fillText(t.t,cx,cy);x.shadowBlur=0}}
   else{x.fillStyle=t.hi?o.hiColor:o.color;x.fillText(t.t,cx,cy)}
   cx+=t.w}});
 if(o.shadow){x.save();x.translate(0,o.shadow);x.globalAlpha=.45;x.strokeStyle='#000';x.lineWidth=o.sw*2;lines.forEach((l,li)=>{let cx=(w-lw[li])/2;for(const t of l){x.strokeText(t.t,cx,pd+lh*(li+.5));cx+=t.w}});x.restore()}
 if(o.glow)pass('g');if(o.sw)pass('s');pass('f');if(o.glow&&o.glowAll){x.globalAlpha=.6;pass('g');x.globalAlpha=1}
 return {c,w,h};
}
const CSUB={px:66,w:960,lines:1};
const subSprite=runs=>T.layout==='cine'?textSprite(runs,{px:CSUB.px,minPx:44,maxW:CSUB.w,maxLines:1,wt:800,color:'#fff',hiColor:T.subHi,stroke:T.subStroke,sw:9,glow:0,shadow:7}):textSprite(runs,{px:SUBPX,minPx:56,maxW:SUBW,maxLines:2,wt:800,color:'#fff',hiColor:T.subHi,stroke:T.subStroke,sw:9,glow:18,glowColor:rgba(T.subGlow,.75),shadow:6});
const kwSprite=t=>textSprite([{text:t,hi:true}],{px:128,minPx:70,maxW:920,maxLines:2,wt:800,lh:1.18,color:T.acc,hiColor:T.acc,stroke:T.stroke,sw:10,glow:42,glowColor:rgba(T.accGlow,.95),glowAll:true});
const titleSprite=t=>textSprite([{text:t,hi:false}],{px:92,minPx:60,maxW:940,maxLines:2,wt:800,lh:1.2,color:T.title,hiColor:T.acc,stroke:T.stroke,sw:10,glow:26,glowColor:rgba(T.titleGlow,.9),glowAll:true});
function pillSprite(t,px,fg,bg,border){
 const tw=measure(t,px,800),pw=tw+px*1.3,ph=px*1.7,pd=24;const c=mkCanvas(pw+pd*2,ph+pd*2),x=c.getContext('2d');
 x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=18;roundRect(x,pd,pd,pw,ph,ph/2);x.fillStyle=bg;x.fill();x.shadowBlur=0;
 if(border){x.lineWidth=4;x.strokeStyle=border;x.stroke()}
 x.font='800 '+px+'px '+FONT;x.textBaseline='middle';x.textAlign='center';x.fillStyle=fg;x.fillText(t,pd+pw/2,pd+ph/2+1);
 return {c,w:c.width,h:c.height};
}
const ESP=new Map();
function emojiSprite(e,px){const k=e+px;if(ESP.has(k))return ESP.get(k);const c=mkCanvas(px*1.5,px*1.5),x=c.getContext('2d');
 x.font=px+'px '+EMOJI;x.textAlign='center';x.textBaseline='middle';x.fillText(e,c.width/2,c.height/2+px*.05);const s={c,w:c.width,h:c.height};ESP.set(k,s);return s}
function drawSprite(c,s,cx,cy,sc=1,a=1,rot=0){if(!s||a<=0||sc<=0)return;c.save();c.globalAlpha*=a;c.translate(cx,cy);if(rot)c.rotate(rot);c.scale(sc,sc);c.drawImage(s.c,-s.w/2,-s.h/2);c.restore()}

/* ---------- nền theo mẫu ---------- */
let BG=null,STAR=null,SPK=null;
function partSprite(kind,col){
 const c=mkCanvas(128,128),s=c.getContext('2d');s.translate(64,64);
 if(kind==='heart'){
  s.shadowColor=col;s.shadowBlur=18;s.fillStyle=col;s.beginPath();s.moveTo(0,30);
  s.bezierCurveTo(-58,-6,-34,-52,0,-22);s.bezierCurveTo(34,-52,58,-6,0,30);s.fill();
 }else if(kind==='bubble'){
  const g=s.createRadialGradient(-12,-14,4,0,0,44);g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.7,'rgba(255,255,255,.06)');g.addColorStop(1,'rgba(255,255,255,.0)');
  s.fillStyle=g;s.beginPath();s.arc(0,0,44,0,7);s.fill();s.lineWidth=4;s.strokeStyle=col;s.globalAlpha=.8;s.stroke();
  s.globalAlpha=1;s.fillStyle='#fff';s.beginPath();s.ellipse(-16,-18,9,5,-.7,0,7);s.fill();
 }else if(kind==='confetti'){
  s.shadowColor=col;s.shadowBlur=10;s.fillStyle=col;s.fillRect(-22,-9,44,18);
  s.shadowBlur=0;s.fillStyle='rgba(255,255,255,.55)';s.fillRect(-22,-9,44,5);
 }else{
  const sg=s.createRadialGradient(0,0,0,0,0,40);sg.addColorStop(0,'rgba(255,255,255,1)');sg.addColorStop(.25,'rgba(255,240,200,.8)');sg.addColorStop(1,'rgba(255,220,255,0)');s.fillStyle=sg;s.beginPath();s.arc(0,0,40,0,7);s.fill();
  s.fillStyle=col;s.beginPath();for(let k=0;k<4;k++){s.rotate(Math.PI/2);s.moveTo(0,-62);s.quadraticCurveTo(5,-5,0,0);s.quadraticCurveTo(-5,-5,0,-62)}s.fill();
 }
 return c;
}
function prepBg(){
 if(BG)return;BG=mkCanvas(W,H);const x=BG.getContext('2d');
 const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,T.bg[0]);g.addColorStop(.45,T.bg[1]);g.addColorStop(1,T.bg[2]);x.fillStyle=g;x.fillRect(0,0,W,H);
 const r1=x.createRadialGradient(W*.8,H*.18,0,W*.8,H*.18,700);r1.addColorStop(0,rgba(T.g1,.35));r1.addColorStop(1,rgba(T.g1,0));x.fillStyle=r1;x.fillRect(0,0,W,H);
 const r2=x.createRadialGradient(W*.15,H*.78,0,W*.15,H*.78,800);r2.addColorStop(0,rgba(T.g2,.35));r2.addColorStop(1,rgba(T.g2,0));x.fillStyle=r2;x.fillRect(0,0,W,H);
 STAR=partSprite(T.part,T.pc);
 if(!SPK){const R=rng(7);SPK={dots:[...Array(90)].map(()=>({x:R()*W,y:R()*H,r:1.2+R()*3,sp:.6+R()*2.4,ph:R()*7})),
  stars:[...Array(28)].map(()=>({x:R()*W,y:R()*H,s:.18+R()*.42,sp:.5+R()*1.6,ph:R()*7,rt:(R()-.5)*.6})),
  bok:[...Array(12)].map(()=>({x:R()*W,y:R()*H,r:40+R()*120,sp:12+R()*30,a:.05+R()*.08}))}}
}
function drawBg(c,t,dim=1){
 c.drawImage(BG,0,0);sparkles(c,t,dim);
}
const wrapY=(y,pad=140)=>((y%(H+pad*2))+H+pad*2)%(H+pad*2)-pad;
function sparkles(c,t,dim){
 c.save();
 for(const b of SPK.bok){const y=wrapY(b.y-t*b.sp,150);c.globalAlpha=b.a*dim;c.fillStyle=T.bok;c.beginPath();c.arc(b.x,y,b.r,0,7);c.fill()}
 c.fillStyle=T.dot;
 for(const d of SPK.dots){c.globalAlpha=dim*(.25+.75*Math.pow(.5+.5*Math.sin(t*d.sp+d.ph),2));c.beginPath();c.arc(d.x,d.y,d.r,0,7);c.fill()}
 if(T.move==='twinkle'){
  for(const s of SPK.stars.slice(0,16)){const a=Math.pow(.5+.5*Math.sin(t*s.sp+s.ph),3);if(a<.03)continue;c.globalAlpha=a*dim;c.save();c.translate(s.x,s.y);c.rotate(t*s.rt);const z=s.s*(.6+.4*a);c.scale(z,z);c.drawImage(STAR,-64,-64);c.restore()}
 }else{
  const up=T.move==='up',list=up?SPK.stars.slice(0,18):SPK.stars;
  for(const s of list){
   const y=up?wrapY(s.y-t*(40+s.sp*45)):wrapY(s.y+t*(70+s.sp*60));
   const x=s.x+Math.sin(t*s.sp+s.ph)*(up?26:40);
   c.globalAlpha=dim*(up?.45+.4*(.5+.5*Math.sin(t*s.sp*2+s.ph)):.85);
   c.save();c.translate(x,y);
   if(up){c.rotate(Math.sin(t+s.ph)*.25);const z=s.s*1.1;c.scale(z,z)}
   else{c.rotate(t*s.rt*5+s.ph);const z=s.s*.9;c.scale(z,z*Math.abs(Math.cos(t*s.sp*2+s.ph))+.15)}
   c.drawImage(STAR,-64,-64);c.restore();
  }
 }
 c.restore();
}

/* ---------- dựng dòng thời gian ---------- */
const CARD={x:90,y:580,w:900,h:640,r:46};
async function decode(blob){
 const ab=await blob.arrayBuffer();const ctx=new OfflineAudioContext(2,1,SR);
 return await new Promise((res,rej)=>{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej)});
}
async function loadMedia(i){
 const m=MEDIA[i];if(!m)return null;const url=URL.createObjectURL(m.blob);
 if(m.type.startsWith('video')){
  const el=document.createElement('video');el.muted=true;el.playsInline=true;el.setAttribute('playsinline','');el.preload='auto';el.src=url;el.loop=true;
  await new Promise(r=>{el.onloadeddata=r;el.onerror=r;setTimeout(r,8000)});
  return {kind:'vid',el,url,blob:m.blob,dur:el.duration||1,w:el.videoWidth||1080,h:el.videoHeight||1920,cur:null};
 }
 const img=new Image();img.src=url;try{await img.decode()}catch(e){await new Promise(r=>{img.onload=img.onerror=r})}
 return {kind:'img',img,url,w:img.naturalWidth||1,h:img.naturalHeight||1};
}
async function build(onProg){
 const d=parse($('#vdText').value);DOC=d;
 const th=(d.tpl&&themeByWord(d.tpl))||themeById(P.tpl);if(d.tpl&&themeByWord(d.tpl)&&P.tpl!==th.id){P.tpl=th.id;saveP()}
 if(!d.steps.length)throw new Error('Kịch bản chưa có bước nào. Bấm "Điền kịch bản mẫu" để xem cách viết.');
 const cine=th.layout==='cine';
 const vo0=resolveVoice(d.voice),lang=langOf(d.lang)||th.lang||'';
 const vo=(vo0||lang)?{id:vo0&&vo0.id,name:vo0&&vo0.name,lang}:null;
 const parts=[];
 if(cine?d.intro:(d.title||d.intro))parts.push({type:'intro',say:d.intro,kw:'',emoji:d.emoji});
 d.steps.forEach((s,i)=>parts.push({type:'step',i,n:d.steps.length,say:s.say,kw:s.kw,emoji:s.emoji,secs:s.secs,cam:s.cam,light:s.light}));
 if(d.outro)parts.push({type:'outro',say:d.outro,kw:''});
 const need=parts.filter(p=>p.say);
 const chars=need.reduce((a,p)=>a+prepSay(p.say).sent.length,0);
 if(V.S.sub&&V.S.sub.character_limit&&chars>V.S.sub.character_limit-V.S.sub.character_count)
  if(!(await ask('Video cần khoảng '+fmtN(chars)+' ký tự, nhiều hơn số còn lại trong gói. Vẫn làm?')))throw new Error('Đã dừng.');
 const plain=p=>p&&p.say?prepSay(p.say).sent:'';
 let k=0;
 for(let j=0;j<parts.length;j++){const p=parts[j];if(stopReq)throw new Error('Đã dừng.');
  if(p.say){onProg('Đang đọc giọng '+(++k)+'/'+need.length+'…',k/need.length*.4);
   const label=p.type==='step'?pad(p.i+1):p.type;
   p.v=await voiceFor(prepSay(p.say).sent,plain(parts[j-1]),plain(parts[j+1]),label,vo);
   p.buf=await decode(p.v.blob);
  }}
 loadSub();
 // thời gian
 let t=0;const scenes=[];
 for(const p of parts){
  const vd=p.buf?p.buf.duration:0;
  const lead=cine?(p.type==='intro'?0.4:p.type==='outro'?0.35:0.15):p.type==='intro'?0.55:p.type==='outro'?0.45:0.35;
  const tail=cine?(p.type==='outro'?1.6:0.35):p.type==='outro'?0.9:0.45;
  let dur=vd?lead+vd+tail:(p.secs||(p.type==='intro'?2.4:2.5));
  if(p.type==='step'&&p.secs)dur=Math.max(dur,p.secs);
  if(p.type==='intro')dur=Math.max(dur,2.4);
  const sub=p.say?buildChunks(p.say,cine?'':p.kw,vd,p.v&&p.v.align,cine?CSUB:null):{chunks:[]};
  const emo=graphemes(p.emoji||'').filter(isEmoji);
  scenes.push(Object.assign(p,{start:t,dur,lead,vd,chunks:sub.chunks,emo}));t+=dur;
 }
 for(const s of scenes){if(s.type==='step')s.media=await loadMedia(s.i)}
 return {scenes,total:t,title:d.title,T:th,lang:lang||$('#lang').value};
}
function starRuns(raw){
 const out=[];let hi=false,cur='';
 for(const ch of (raw||'').replace(/\[[^\]]*\]\s*/g,'')){if(ch==='*'){if(cur)out.push({text:cur,hi});cur='';hi=!hi;continue}cur+=ch}
 if(cur)out.push({text:cur,hi});return out.map(r=>({text:r.text.replace(/\s+/g,' '),hi:r.hi})).filter(r=>r.text.trim()||out.length>1);
}
function prepSprites(tl){
 const lang=tl.lang||$('#lang').value;
 if(T.layout==='cine'){
  tl.titleSp=tl.title?textSprite([{text:tl.title,hi:false}],{px:104,minPx:62,maxW:960,maxLines:1,wt:800,lh:1.2,color:'#fff',hiColor:T.acc,stroke:'#120c10',sw:10,glow:34,glowColor:rgba(T.titleGlow,.75),glowAll:true,shadow:8}):null;
  for(const s of tl.scenes){s.sp={subs:s.chunks.map(c=>subSprite(c.runs))};
   if(s.type==='outro')s.sp.q=textSprite(starRuns(s.say),{px:100,minPx:60,maxW:900,maxLines:4,wt:800,lh:1.25,color:'#fff',hiColor:T.acc,stroke:'#120c10',sw:10,glow:30,glowColor:rgba(T.accGlow,.7),shadow:8})}
  return;
 }
 for(const s of tl.scenes){
  s.sp={subs:s.chunks.map(c=>subSprite(c.runs))};
  if(s.type==='step'){s.sp.kw=s.kw?kwSprite(s.kw):null;s.sp.tag=pillSprite((s.i+1)+'/'+s.n,46,T.tagFg,T.tagBg,T.tagBorder)}
  if(s.type==='intro'){s.sp.title=tl.title?titleSprite(tl.title):null;
   if(!T.introBox){s.sp.shop=T.brand?pillSprite(T.brand,58,T.shopFg,T.shopBg,T.shopBorder):null;continue}
   const n=tl.scenes.filter(x=>x.type==='step').length;
   s.sp.num=textSprite([{text:String(n),hi:true}],{px:300,minPx:300,maxW:900,maxLines:1,wt:800,lh:1,color:T.acc,hiColor:T.acc,stroke:T.stroke,sw:12,glow:50,glowColor:rgba(T.accGlow,.95),glowAll:true});
   s.sp.lbl=textSprite([{text:STEPWORD[lang]??STEPWORD.lo,hi:false}],{px:84,minPx:60,maxW:520,maxLines:1,wt:800,lh:1.1,color:T.title,hiColor:T.title,stroke:T.stroke,sw:8,glow:0});
   s.sp.shop=T.brand?pillSprite(T.brand,54,T.shopFg,T.shopBg,T.shopBorder):null}
  if(s.type==='outro'){
   s.sp.pre=T.outroPre?textSprite([{text:T.outroPre,hi:false}],{px:100,minPx:60,maxW:860,maxLines:1,wt:800,lh:1.1,color:'#fff',hiColor:'#fff',stroke:T.stroke,sw:10,glow:18,glowColor:rgba(T.titleGlow,.8),glowAll:true}):null;
   s.sp.shop=T.brand&&textSprite([{text:T.brand,hi:true}],{px:118,minPx:80,maxW:860,maxLines:2,wt:800,lh:1.15,color:T.acc,hiColor:T.acc,stroke:T.stroke,sw:10,glow:46,glowColor:rgba(T.accGlow,.95),glowAll:true})}
 }
}

/* ---------- vẽ một khung hình ---------- */
function cover(c,src,sw,sh,x,y,w,h,zoom,dx){
 const s=Math.max(w/sw,h/sh)*zoom,dw=sw*s,dh=sh*s;c.drawImage(src,x+(w-dw)/2+dx,y+(h-dh)/2,dw,dh);
}
function mediaSrc(m){if(!m)return null;if(m.kind==='img')return m.img;return m.cur||((m.el.readyState>=2)?m.el:null)}
function drawFrame(c,t,tl){
 if(tl.T)useTheme(tl.T);if(T.layout==='cine')return drawCine(c,t,tl);prepBg();
 const sc=tl.scenes.find(s=>t>=s.start&&t<s.start+s.dur)||tl.scenes[tl.scenes.length-1];
 const lt=t-sc.start,full=P.frame==='full'&&sc.type==='step'&&sc.media;
 c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;
 if(full){
  c.fillStyle='rgb('+T.base+')';c.fillRect(0,0,W,H);
  const src=mediaSrc(sc.media);if(src){const p=lt/sc.dur;cover(c,src,sc.media.w,sc.media.h,0,0,W,H,1.04+.06*p,0)}
  const g=c.createLinearGradient(0,0,0,H);[[0,.82],[.3,.1],[.6,0],[.78,.55],[1,.7]].forEach(([o,a])=>g.addColorStop(o,rgba(T.base,a)));
  c.fillStyle=g;c.fillRect(0,0,W,H);sparkles(c,t,.55);
 }else drawBg(c,t);
 const intro=Math.min(1,lt/0.35);
 c.save();const z=1+.035*(1-eOut(intro));c.translate(W/2,H/2);c.scale(z,z);c.translate(-W/2,-H/2);
 if(sc.type==='intro')drawIntro(c,sc,lt,t);
 else if(sc.type==='step')drawStep(c,sc,lt,t,full);
 else drawOutro(c,sc,lt,t);
 c.restore();
 drawSubs(c,sc,lt);
 if(lt<0.22){c.globalAlpha=.28*(1-lt/0.22);c.fillStyle='#fff';c.fillRect(0,0,W,H);c.globalAlpha=1}
 // mờ dần cuối video
 const end=tl.total-t;if(end<0.35){c.globalAlpha=1-end/0.35;c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalAlpha=1}
}
/* ---------- mẫu Truyện phim (kiểu kênh Joke & Mind) ---------- */
let CN=null;
function prepCine(){
 if(CN)return;CN={};
 const v=mkCanvas(W,H),x=v.getContext('2d');const g=x.createRadialGradient(W/2,H*.45,H*.2,W/2,H*.5,H*.75);
 g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(.55,'rgba(0,0,0,.3)');g.addColorStop(1,'rgba(0,0,0,.95)');x.fillStyle=g;x.fillRect(0,0,W,H);CN.vig=v;
 const R=rng(11);
 CN.grain=[0,1,2,3].map(()=>{const c=mkCanvas(360,640),gx=c.getContext('2d');const im=gx.createImageData(360,640);
  for(let i=0;i<im.data.length;i+=4){const q=R()*255|0;im.data[i]=im.data[i+1]=im.data[i+2]=q;im.data[i+3]=255}gx.putImageData(im,0,0);return c});
 CN.dust=[...Array(46)].map(()=>({x:R()*W,y:R()*H,r:1.2+R()*3.4,sp:.4+R()*1.4,ph:R()*7,vy:6+R()*18,vx:(R()-.5)*10}));
}
const GRADES={am:{tint:'255,150,70',a:.22,mode:'soft-light',vig:.55,lamp:'255,180,100'},
 dem:{tint:'30,55,130',a:.5,mode:'multiply',vig:.8,lamp:'120,150,255'},
 ngay:{tint:'255,235,200',a:.1,mode:'soft-light',vig:.35,lamp:'255,240,210'},
 hoanghon:{tint:'255,100,40',a:.3,mode:'soft-light',vig:.6,lamp:'255,140,70'},
 cu:{tint:'120,74,30',a:.55,mode:'color',vig:.65,lamp:'230,190,140'}};
const GRADEW={am:['am','warm','vang','am ap'],dem:['dem','toi','night','ban dem','dem toi'],ngay:['ngay','sang','day','ban ngay','troi sang'],
 hoanghon:['hoang hon','chieu','sunset','chieu ta'],cu:['cu','xua','hoi tuong','sepia','ky uc']};
const gradeOf=w=>{const n=norm(w||'');for(const k in GRADEW)if(GRADEW[k].includes(n))return GRADES[k];return GRADES.am};
const CAMS={wide:{z:[1.03,1.09],x:[0,0],y:[0,0]},close:{z:[1.24,1.34],x:[0,0],y:[-30,-60]},push:{z:[1.02,1.24],x:[0,0],y:[0,-20]},
 low:{z:[1.14,1.18],x:[0,0],y:[90,-50]},high:{z:[1.14,1.18],x:[0,0],y:[-90,50]},left:{z:[1.2,1.2],x:[-80,80],y:[0,0]},
 right:{z:[1.2,1.2],x:[80,-80],y:[0,0]},still:{z:[1.05,1.05],x:[0,0],y:[0,0]}};
const CAMW={wide:['rong','toan canh','wide','xa','canh rong'],close:['can','gan','can canh','close','closeup','close up'],push:['day vao','zoom','zoom vao','push','tien vao','dua vao'],
 low:['thap','goc thap','low','ngua'],high:['cao','goc cao','high','tu tren'],left:['lia trai','trai','left','pan left'],
 right:['lia phai','phai','right','pan right'],still:['dung','tinh','co dinh','still','dung yen']};
const CYCLE=['wide','close','right','push','low','left','high'];
const camOf=sc=>{const n=norm(sc.cam||'');for(const k in CAMW)if(CAMW[k].includes(n))return CAMS[k];return CAMS[CYCLE[sc.i%CYCLE.length]]};
const smooth=p=>{p=clamp(p);return p*p*(3-2*p)};
const lerp=(a,b,p)=>a+(b-a)*p;
function cineBack(c,gr,px,py){
 const X=-320,Y=-320,BW=W+640,BH=H+640;
 const g=c.createLinearGradient(0,Y,0,Y+BH);g.addColorStop(0,'#0a0910');g.addColorStop(.55,'#1d1520');g.addColorStop(1,'#3a2418');c.fillStyle=g;c.fillRect(X,Y,BW,BH);
 const lx=W*.3+px*.3,ly=H*.22+py*.3;const r=c.createRadialGradient(lx,ly,0,lx,ly,1100);
 r.addColorStop(0,rgba(gr.lamp,.55));r.addColorStop(.4,rgba(gr.lamp,.16));r.addColorStop(1,rgba(gr.lamp,0));c.fillStyle=r;c.fillRect(X,Y,BW,BH);
 const f=c.createRadialGradient(W/2,H*.8,0,W/2,H*.8,700);f.addColorStop(0,'rgba(255,200,140,.12)');f.addColorStop(1,'rgba(255,200,140,0)');c.fillStyle=f;c.fillRect(X,Y,BW,BH);
}
function grade(c,gr){c.save();c.globalCompositeOperation=gr.mode;c.globalAlpha=gr.a;c.fillStyle='rgb('+gr.tint+')';c.fillRect(0,0,W,H);c.restore()}
function cineShot(c,sc,lt,t){
 const cam=camOf(sc),gr=gradeOf(sc.light),e=smooth(lt/sc.dur);
 const z=lerp(cam.z[0],cam.z[1],e),dx=lerp(cam.x[0],cam.x[1],e),dy=lerp(cam.y[0],cam.y[1],e);
 const sx=Math.sin(t*1.7+sc.i*2.1)*3+Math.sin(t*3.3+1)*1.6,sy=Math.cos(t*1.3+sc.i)*3+Math.sin(t*2.9)*1.4,rot=Math.sin(t*.8+sc.i)*.0025;
 c.save();c.translate(W/2+dx+sx,H/2+dy+sy);c.rotate(rot);c.scale(z,z);c.translate(-W/2,-H/2);
 const src=mediaSrc(sc.media);
 if(src)cover(c,src,sc.media.w,sc.media.h,0,0,W,H,1,0);
 else{
  cineBack(c,gr,dx,dy);
  const em=sc.emo[0]||T.emo[sc.i%T.emo.length];
  c.save();c.translate(dx*.6,dy*.6);
  c.fillStyle='rgba(0,0,0,.45)';c.beginPath();c.ellipse(W/2,H*.5+215,230,46,0,0,7);c.fill();
  drawSprite(c,emojiSprite(em,330),W/2,H*.5+Math.sin(t*1.6)*8,1,1);c.restore();
  if(sc.emo[1]){c.save();c.translate(dx*1.3,dy*1.3);drawSprite(c,emojiSprite(sc.emo[1],150),W*.78,H*.34,1,.9);c.restore()}
 }
 c.restore();grade(c,gr);return gr;
}
function cineFx(c,t,gr){
 c.save();c.globalCompositeOperation='lighter';c.fillStyle='rgb('+gr.lamp+')';
 for(const d of CN.dust){const y=wrapY(d.y-t*d.vy,40),x=d.x+Math.sin(t*d.sp+d.ph)*30+t*d.vx,xx=((x%W)+W)%W;
  c.globalAlpha=.1+.35*Math.pow(.5+.5*Math.sin(t*d.sp*1.7+d.ph),2);c.beginPath();c.arc(xx,y,d.r,0,7);c.fill()}
 c.restore();
 c.save();c.globalAlpha=gr.vig;c.drawImage(CN.vig,0,0);c.restore();
 c.save();c.globalCompositeOperation='overlay';c.globalAlpha=.09;c.imageSmoothingEnabled=false;c.drawImage(CN.grain[Math.floor(t*24)%4],0,0,W,H);c.restore();
}
function drawCine(c,t,tl){
 prepCine();c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;c.globalCompositeOperation='source-over';
 const sc=tl.scenes.find(s=>t>=s.start&&t<s.start+s.dur)||tl.scenes[tl.scenes.length-1];
 const lt=t-sc.start;let gr=GRADES.am;
 if(sc.type==='step')gr=cineShot(c,sc,lt,t);
 else{
  const first=tl.scenes.find(s=>s.type==='step');
  const img=sc.type==='intro'&&first&&first.media&&first.media.kind==='img'?first.media:null;
  c.save();const z=1.04+.05*smooth(lt/sc.dur);c.translate(W/2,H/2);c.scale(z,z);c.translate(-W/2,-H/2);
  if(img){cover(c,img.img,img.w,img.h,0,0,W,H,1,0);c.fillStyle='rgba(0,0,0,.55)';c.fillRect(-100,-100,W+200,H+200)}
  else cineBack(c,gr,0,0);
  c.restore();grade(c,gr);
 }
 cineFx(c,t,gr);
 const noIntro=!tl.scenes.some(s=>s.type==='intro');
 if(sc.type==='intro'&&tl.titleSp){const p=eOut(lt/.7);drawSprite(c,tl.titleSp,W/2,820+30*(1-p),1+.04*(1-p),p)}
 if(sc.type==='step'&&sc.i===0&&noIntro&&tl.titleSp){const a=Math.min(eOut(lt/.45),clamp((2.9-lt)/.5));if(a>0)drawSprite(c,tl.titleSp,W/2,420,1+.03*(1-a),a)}
 if(sc.type==='outro'){
  const p=eBack(lt/.55);drawSprite(c,sc.sp.q,W/2,800,p,Math.min(1,p*1.4));
  const hp=eBack((lt-.5)/.5);drawSprite(c,emojiSprite(sc.emo[0]||T.heart,150),W/2,1200-Math.abs(Math.sin(t*3.2))*34,hp,1);
 }else drawSubs(c,sc,lt);
 if(lt<.14&&sc.start>0){c.globalAlpha=.75*(1-lt/.14);c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalAlpha=1}
 if(t<.25){c.globalAlpha=1-t/.25;c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalAlpha=1}
 const end=tl.total-t;if(end<0.35){c.globalAlpha=1-end/0.35;c.fillStyle='#000';c.fillRect(0,0,W,H);c.globalAlpha=1}
}
function stickers(c,sc,lt,t,pos,list){
 list.forEach((e,k)=>{const p=pos[k%pos.length];const ap=eBack((lt-.25-k*.12)/.45);if(ap<=0)return;
  const bob=Math.sin(t*2.1+k*1.7)*14,rot=Math.sin(t*1.3+k)*.14;drawSprite(c,emojiSprite(e,p[2]||100),p[0],p[1]+bob,ap,Math.min(1,ap*1.3),rot)});
}
function drawStep(c,sc,lt,t,full){
 const sp=sc.sp;
 const tg=eOut(lt/.35);drawSprite(c,sp.tag,W/2,250-40*(1-tg),1,tg);
 if(sp.kw){const kp=eBack((lt-.05)/.42);const pulse=1+.025*Math.sin(t*4);drawSprite(c,sp.kw,W/2,440,kp*pulse,Math.min(1,kp*1.5))}
 const cp=eOut((lt-.08)/.45);
 let emo=sc.emo.length?sc.emo.slice():[T.emo[sc.i%T.emo.length],T.emo[(sc.i+3)%T.emo.length]];
 if(!full){
  c.save();c.globalAlpha=cp;c.translate(0,70*(1-cp));
  const {x,y,w,h,r}=CARD;
  if(sc.media){
   c.save();c.shadowColor=rgba(T.cardGlow,.55);c.shadowBlur=50;roundRect(c,x,y,w,h,r);c.fillStyle='rgb('+T.base+')';c.fill();c.restore();
   c.save();roundRect(c,x,y,w,h,r);c.clip();const src=mediaSrc(sc.media);
   if(src)cover(c,src,sc.media.w,sc.media.h,x,y,w,h,1+.07*(lt/sc.dur),sc.media.kind==='img'?-18*(lt/sc.dur):0);c.restore();
   roundRect(c,x,y,w,h,r);c.lineWidth=8;c.strokeStyle='rgba(255,255,255,.92)';c.stroke();
  }else{
   const big=emo.shift()||'✨';
   const g=c.createRadialGradient(W/2,y+h/2,0,W/2,y+h/2,330);g.addColorStop(0,rgba(T.accGlow,.42));g.addColorStop(.55,rgba(T.cardGlow,.16));g.addColorStop(1,rgba(T.cardGlow,0));
   c.fillStyle=g;c.beginPath();c.arc(W/2,y+h/2,330,0,7);c.fill();
   c.save();c.globalAlpha*=.9;c.lineWidth=6;c.setLineDash([18,16]);c.lineDashOffset=-t*30;c.strokeStyle=rgba(T.accGlow,.7);c.beginPath();c.arc(W/2,y+h/2,250,0,7);c.stroke();c.restore();
   const bp=eBack((lt-.12)/.5);drawSprite(c,emojiSprite(big,240),W/2,y+h/2+Math.sin(t*2.4)*16,bp,1,Math.sin(t*1.7)*.08);
  }
  c.restore();
 }
 if(!emo.length)emo=[T.emo[(sc.i+5)%T.emo.length]];
 stickers(c,sc,lt,t,full?[[150,700,110],[930,760,100],[160,1130,96]]:[[118,600,112],[962,650,104],[130,1190,96],[950,1180,96]],emo.slice(0,4));
}
function drawIntro(c,sc,lt,t){
 const sp=sc.sp;
 if(!T.introBox){
  if(sp.title){const p=eBack(lt/.45);drawSprite(c,sp.title,W/2,430,p*(1+.03*Math.sin(t*5)),Math.min(1,p*1.4))}
  const bp=eBack((lt-.12)/.5);drawSprite(c,emojiSprite(sc.emo[0]||T.emo[0],300),W/2,880-Math.abs(Math.sin(t*3.4))*70,bp,1,Math.sin(t*2.2)*.1);
  const pp=eOut((lt-.45)/.4);drawSprite(c,sp.shop,W/2,1190+30*(1-pp),1,pp);
  stickers(c,sc,lt,t,[[170,620,110],[910,660,110],[180,1060,100],[900,1050,100]],sc.emo.length>1?sc.emo.slice(1):[T.emo[0],T.emo[1],T.emo[2],T.emo[5]]);
  return;
 }
 if(sp.title){const p=eBack(lt/.5);drawSprite(c,sp.title,W/2,330,p,Math.min(1,p*1.4))}
 const bp=eBack((lt-.2)/.55);
 if(bp>0){c.save();c.globalAlpha=Math.min(1,bp*1.3);c.translate(W/2,770);c.scale(bp,bp);
  c.shadowColor=rgba(T.accGlow,.8);c.shadowBlur=40;roundRect(c,-300,-280,600,560,64);c.fillStyle=T.boxFill;c.fill();
  c.lineWidth=7;c.strokeStyle=T.acc;c.stroke();c.shadowBlur=0;c.restore();
  const pulse=1+.03*Math.sin(t*4.5);drawSprite(c,sp.num,W/2,720,bp*pulse,1);drawSprite(c,sp.lbl,W/2,935,bp,1)}
 const pp=eOut((lt-.55)/.4);drawSprite(c,sp.shop,W/2,1140+30*(1-pp),1,pp);
 stickers(c,sc,lt,t,[[170,560,110],[910,600,110],[180,1020,100],[900,1010,100]],sc.emo.length?sc.emo:[T.emo[0],T.emo[6],T.emo[1],T.emo[3]]);
}
function drawOutro(c,sc,lt,t){
 if(sc.sp.pre){const q=eBack(lt/.4);drawSprite(c,sc.sp.pre,W/2,470,q,Math.min(1,q*1.4))}
 const p=eBack((lt-(sc.sp.pre?.18:0))/.5);drawSprite(c,sc.sp.shop,W/2,sc.sp.pre?640:620,p*(1+.02*Math.sin(t*3)),Math.min(1,p*1.4));
 const hp=eBack((lt-.25)/.5);drawSprite(c,emojiSprite(sc.emo[0]||T.heart,220),W/2,930+Math.sin(t*2.2)*16,hp,1);
 stickers(c,sc,lt,t,[[160,880,100],[920,880,100],[200,1110,96],[880,1110,96]],sc.emo.slice(1).length?sc.emo.slice(1):T.emo.slice(0,4));
}
function drawSubs(c,sc,lt){
 if(!sc.chunks.length)return;const vt=lt-sc.lead;if(vt<-0.05)return;
 let k=0;for(let i=0;i<sc.chunks.length;i++)if(vt>=sc.chunks[i].t0-0.04)k=i;
 const ch=sc.chunks[k];
 if(T.layout==='cine'){drawSprite(c,sc.sp.subs[k],W/2,1300,1,clamp((vt-ch.t0+.06)/.12));return}const p=eBack((vt-ch.t0+0.04)/.18);
 drawSprite(c,sc.sp.subs[k],W/2,1370,.9+.1*p,Math.min(1,.4+p));
}

/* ---------- âm thanh ---------- */
async function mixAudio(tl){
 const len=Math.ceil(tl.total*SR)+SR/10;const ac=new OfflineAudioContext(2,len,SR);
 const master=ac.createGain();master.gain.value=1;master.connect(ac.destination);
 for(const s of tl.scenes){
  if(s.buf){const n=ac.createBufferSource();n.buffer=s.buf;n.connect(master);n.start(s.start+s.lead)}
  if(tl.T&&tl.T.layout==='cine'){if(P.pop&&s.type==='outro')boom(ac,master,s.start+.05);continue}
  if(P.pop&&s.type==='step'&&s.kw)pop(ac,master,s.start+.08);
  if(P.pop&&s.type!=='step')chime(ac,master,s.start+.15);
 }
 if(MUSIC){try{const mb=await decode(MUSIC.blob);const n=ac.createBufferSource();n.buffer=mb;n.loop=true;const g=ac.createGain();
  g.gain.setValueAtTime(0,0);g.gain.linearRampToValueAtTime(P.musicVol,.6);g.gain.setValueAtTime(P.musicVol,Math.max(.7,tl.total-1.3));g.gain.linearRampToValueAtTime(0,tl.total);
  n.connect(g);g.connect(master);n.start(0)}catch(e){toast('Không đọc được file nhạc nền, bỏ qua nhạc.',1)}}
 return await ac.startRendering();
}
function pop(ac,out,t){const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(520,t);o.frequency.exponentialRampToValueAtTime(1500,t+.09);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.32,t+.012);g.gain.exponentialRampToValueAtTime(.001,t+.16);o.connect(g);g.connect(out);o.start(t);o.stop(t+.2)}
function boom(ac,out,t){const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(38,t+1.1);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.55,t+.02);g.gain.exponentialRampToValueAtTime(.001,t+1.4);o.connect(g);g.connect(out);o.start(t);o.stop(t+1.5)}
function chime(ac,out,t){[1318.5,1760,2637].forEach((f,k)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.value=f;const s=t+k*.07;
 g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.12,s+.01);g.gain.exponentialRampToValueAtTime(.001,s+.7);o.connect(g);g.connect(out);o.start(s);o.stop(s+.75)})}

/* ---------- xem trước ---------- */
const cv=$('#vdCv'),cx=cv.getContext('2d');
let PV={ac:null,src:null,t0:0,playing:false,raf:0,at:0};
function redraw(){if(!TL)return;drawFrame(cx,PV.at,TL)}
function pvStop(){PV.playing=false;cancelAnimationFrame(PV.raf);try{PV.src&&PV.src.stop()}catch(e){}PV.src=null;
 TL&&TL.scenes.forEach(s=>s.media&&s.media.kind==='vid'&&s.media.el.pause());$('#vdPlay').textContent='▶ Xem trước'}
async function pvPlay(){
 if(!TL||!OUT)return;if(PV.playing)return pvStop();
 const AC=window.AudioContext||window.webkitAudioContext;PV.ac=PV.ac||new AC();await PV.ac.resume();
 if(PV.at>=TL.total-0.05)PV.at=0;
 const src=PV.ac.createBufferSource();src.buffer=OUT.audio;src.connect(PV.ac.destination);src.start(0,PV.at);PV.src=src;
 PV.t0=PV.ac.currentTime-PV.at;PV.playing=true;$('#vdPlay').textContent='❚❚ Dừng';let lastSc=null;
 const loop=()=>{if(!PV.playing)return;const t=PV.ac.currentTime-PV.t0;PV.at=t;
  if(t>=TL.total){PV.at=TL.total;pvStop();redraw();return}
  const sc=TL.scenes.find(s=>t>=s.start&&t<s.start+s.dur);
  if(sc!==lastSc){if(lastSc&&lastSc.media&&lastSc.media.kind==='vid')lastSc.media.el.pause();
   if(sc&&sc.media&&sc.media.kind==='vid'){const m=sc.media;m.cur=null;try{m.el.currentTime=(t-sc.start)%Math.max(.1,m.dur)}catch(e){}m.el.play().catch(()=>{})}lastSc=sc}
  drawFrame(cx,t,TL);$('#vdSeek').value=t/TL.total*1000;$('#vdTime').textContent=fmtT(t)+' / '+fmtT(TL.total);
  PV.raf=requestAnimationFrame(loop)};
 loop();
}
$('#vdPlay').onclick=pvPlay;
$('#vdSeek').oninput=async()=>{if(!TL)return;pvStop();PV.at=$('#vdSeek').value/1000*TL.total;
 const sc=TL.scenes.find(s=>PV.at>=s.start&&PV.at<s.start+s.dur);
 if(sc&&sc.media&&sc.media.kind==='vid'){const m=sc.media;m.cur=null;await seekEl(m.el,(PV.at-sc.start)%Math.max(.1,m.dur))}
 redraw();$('#vdTime').textContent=fmtT(PV.at)+' / '+fmtT(TL.total)};
function seekEl(el,t){return new Promise(r=>{let done=false;const f=()=>{if(done)return;done=true;el.removeEventListener('seeked',f);r()};el.addEventListener('seeked',f);try{el.currentTime=t}catch(e){f()}setTimeout(f,1500)})}

/* ---------- xuất MP4 ---------- */
let MB=null;
async function mb(){if(MB)return MB;MB=await import('mediabunny');return MB}
async function exportFast(tl,audio,onProg){
 const M=await mb();
 const vOk=await M.canEncodeVideo('avc',{width:W,height:H,bitrate:8e6,frameRate:FPS}).catch(()=>false);
 if(!vOk)return null;
 if(!(await M.canEncodeAudio('aac',{numberOfChannels:2,sampleRate:SR}).catch(()=>false))){
  onProg('Đang tải bộ mã hóa âm thanh…');const A=await import('./lib/mediabunny-aac-encoder.min.mjs');A.registerAacEncoder();
 }
 const ec=mkCanvas(W,H),ex=ec.getContext('2d',{alpha:false});
 const out=new M.Output({format:new M.Mp4OutputFormat({fastStart:'in-memory'}),target:new M.BufferTarget()});
 const vs=new M.CanvasSource(ec,{codec:'avc',bitrate:8e6,keyFrameInterval:1});out.addVideoTrack(vs,{frameRate:FPS});
 const as=new M.AudioBufferSource({codec:'aac',bitrate:192e3});out.addAudioTrack(as);
 await out.start();
 // nguồn khung hình clip
 const clipIt=new Map();
 const frameOf=async(sc,t)=>{const m=sc.media;if(!m||m.kind!=='vid')return;
  let it=clipIt.get(sc);
  if(it===undefined){it=null;try{const inp=new M.Input({source:new M.BlobSource(m.blob),formats:M.ALL_FORMATS});const tr=await inp.getPrimaryVideoTrack();
   if(tr&&await tr.canDecode()){const sink=new M.CanvasSink(tr,{width:Math.min(1080,tr.displayWidth),poolSize:3});const dur=await tr.computeDuration();m.dur=dur||m.dur;
    const first=await tr.getFirstTimestamp().catch(()=>0);
    const n=Math.ceil(sc.dur*FPS)+1;const ts=function*(){for(let k=0;k<n;k++)yield first+((k/FPS)%Math.max(.1,m.dur))}();
    it=sink.canvasesAtTimestamps(ts);}}catch(e){it=null}
   clipIt.set(sc,it)}
  if(it){const r=await it.next();if(!r.done&&r.value){m.cur=r.value.canvas;m.w=m.cur.width;m.h=m.cur.height}}
  else{m.cur=null;await seekEl(m.el,(t-sc.start)%Math.max(.1,m.dur))}
 };
 const N=Math.ceil(tl.total*FPS);let audioDone=false;
 const addAudio=(async()=>{await as.add(audio);as.close();audioDone=true})();
 for(let f=0;f<N;f++){if(stopReq){await out.cancel();throw new Error('Đã dừng.')}
  const t=f/FPS;const sc=tl.scenes.find(s=>t>=s.start&&t<s.start+s.dur);if(sc)await frameOf(sc,t);
  drawFrame(ex,t,tl);await vs.add(t,1/FPS);
  if(f%6===0){onProg('Đang xuất video '+Math.round(100*f/N)+'%',.45+.55*f/N);if(f%30===0){cx.drawImage(ec,0,0)}}
 }
 for(const it of clipIt.values())if(it)try{await it.return()}catch(e){}
 vs.close();await addAudio;await out.finalize();
 return {blob:new Blob([out.target.buffer],{type:'video/mp4'}),ext:'mp4'};
}
async function exportRealtime(tl,audio,onProg){
 if(!cv.captureStream||!window.MediaRecorder)throw new Error('Trình duyệt này chưa xuất được video. Hãy mở bằng Safari (iOS 16.4 trở lên) hoặc Chrome mới.');
 const types=['video/mp4;codecs=avc1.640028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'];
 const mime=types.find(t=>MediaRecorder.isTypeSupported(t))||'';
 const AC=window.AudioContext||window.webkitAudioContext;const ac=new AC({sampleRate:SR});await ac.resume();
 const dest=ac.createMediaStreamDestination();const src=ac.createBufferSource();src.buffer=audio;src.connect(dest);
 const vs=cv.captureStream(FPS);const stream=new MediaStream([...vs.getVideoTracks(),...dest.stream.getAudioTracks()]);
 const rec=new MediaRecorder(stream,mime?{mimeType:mime,videoBitsPerSecond:8e6,audioBitsPerSecond:192e3}:{});const chunks=[];
 rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
 const done=new Promise(r=>rec.onstop=r);
 drawFrame(cx,0,tl);rec.start(1000);const t0=ac.currentTime+0.1;src.start(t0);let lastSc=null;
 await new Promise(res=>{const loop=()=>{if(stopReq){rec.stop();src.stop();return res()}
  const t=ac.currentTime-t0;if(t>=tl.total+0.15){rec.stop();return res()}
  const tt=Math.max(0,t);const sc=tl.scenes.find(s=>tt>=s.start&&tt<s.start+s.dur);
  if(sc!==lastSc){if(lastSc&&lastSc.media&&lastSc.media.kind==='vid')lastSc.media.el.pause();if(sc&&sc.media&&sc.media.kind==='vid'){sc.media.cur=null;sc.media.el.currentTime=0;sc.media.el.play().catch(()=>{})}lastSc=sc}
  drawFrame(cx,Math.min(tt,tl.total-0.001),tl);onProg('Đang quay video '+Math.round(100*tt/tl.total)+'% · giữ màn hình mở',.45+.55*tt/tl.total);requestAnimationFrame(loop)};loop()});
 await done;ac.close();if(stopReq)throw new Error('Đã dừng.');
 const type=(rec.mimeType||mime||'video/webm').split(';')[0];
 return {blob:new Blob(chunks,{type}),ext:type.includes('mp4')?'mp4':'webm'};
}

/* ---------- nút Tạo video ---------- */
async function fontsReady(){
 const fs=['800 66px "Noto Sans"','800 66px "Noto Sans Lao"','800 66px "Noto Sans Thai"'];
 try{await Promise.race([Promise.all(fs.map(f=>document.fonts.load(f,'Aກก'))),new Promise(r=>setTimeout(r,4000))])}catch(e){}
}
const prog=(m,p)=>{$('#vdInfo').textContent=m;if(p!=null)$('#vdBar').style.width=(100*clamp(p)).toFixed(1)+'%'};
let wake=null;
$('#vdGo').onclick=async()=>{
 if(busy){stopReq=true;return}
 if(!V.getKey()){toast('Chưa có khóa API. Vào mục Khóa API để nhập.',1);return}
 busy=true;stopReq=false;pvStop();msg('#vdMsg','');const b=$('#vdGo');b.textContent='Dừng';$('#vdOut').hidden=true;
 try{wake=await navigator.wakeLock?.request('screen')}catch(e){}
 try{
  prog('Đang chuẩn bị…',0);await fontsReady();prepBg();
  if(TL)TL.scenes.forEach(s=>{if(s.media){s.media.el&&s.media.el.pause();URL.revokeObjectURL(s.media.url)}});
  TL=await build(prog);useTheme(TL.T);prepSprites(TL);
  prog('Đang ghép âm thanh…',.42);const audio=await mixAudio(TL);
  OUT={audio,blob:null};PV.at=0;drawFrame(cx,0,TL);$('#vdOut').hidden=false;$('#vdDlRow').hidden=true;
  $('#vdTime').textContent='0:00 / '+fmtT(TL.total);
  let r=null;
  try{r=await exportFast(TL,audio,prog)}catch(e){if(/Đã dừng/.test(e.message))throw e;console.warn('fast export failed',e);r=null}
  if(!r){prog('Đang quay video theo thời gian thật…',.45);r=await exportRealtime(TL,audio,prog)}
  OUT.blob=r.blob;OUT.name=(TL.T.file||'video')+'_video_'+today()+'.'+r.ext;
  prog('Xong · video '+fmtT(TL.total)+' · '+(r.blob.size/1048576).toFixed(1)+' MB'+(r.ext!=='mp4'?' · file WEBM (trình duyệt này không xuất MP4)':''),1);
  $('#vdDlRow').hidden=false;PV.at=Math.min(1.3,TL.total*.1);$('#vdSeek').value=PV.at/TL.total*1000;redraw();toast('Video đã xong');
  $('#vdOut').scrollIntoView({behavior:'smooth',block:'start'});
 }catch(e){prog('',0);msg('#vdMsg',esc(e.message||String(e)),!/Đã dừng/.test(e.message))}
 finally{busy=false;stopReq=false;b.textContent='Tạo video';try{wake&&wake.release()}catch(e){}wake=null}
};
$('#vdShare').onclick=()=>OUT&&OUT.blob&&shareFile(OUT.blob,OUT.name);
$('#vdDl').onclick=()=>OUT&&OUT.blob&&save(OUT.blob,OUT.name);

window.VID={onShow(){syncVoice();renderSteps()}};
try{new MutationObserver(syncVoice).observe($('#voice'),{childList:true,subtree:true})}catch(e){}
$('#voice').addEventListener('change',syncVoice);$('#model').addEventListener('change',syncVoice);$('#lang').addEventListener('change',syncVoice);
renderSteps();
}
