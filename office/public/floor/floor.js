
/* ───────── 그림 바꿔 끼우기 ─────────
   실사 그림이 나오면 '번호': '그림 주소' 만 적으면 자리표시 대신 그림이 보여요.
   예) 'B-01': 'https://…/front.webp', 'E02-S1': 'https://…/secretary-work.png'        */
const IMAGES = {
  'B-01': 'img/B-01_front.webp',   // 프런트 · 대표님이 고른 1-1 (미래형 미니멀, 통창 햇살)
  'B-02': 'img/B-02_boss.webp',    // 대표실 · 실장석 (곡면 유리 너머)
  'B-03': 'img/B-03_make.webp',    // 제작 구역
  'B-04': 'img/B-04_site.webp',    // 사이트팀 구역
  'B-05': 'img/B-05_lounge.webp',  // 라운지 · 긴급석 · 관리실
  'M-01': 'img/M-01_map.webp',     // 층 안내도 (위에서 본 그림)
  'R-01': 'img/R-01_robot.webp',   // 서빙 로봇 (배경 뺀 그림)
  'M-02': 'img/MAIN_BIG_3.webp',   // 넓은 오픈 오피스 · 모든 카운터 건너편에만 의자 (나노)
  'B-06': 'img/BOSS1P_2.webp',     // 대표실 1인칭 (대표 책상 너머로 직원이 와서 섬)
  'B-07': 'img/MEET_BIG_2.webp'    // 큰 회의실 12석 1인칭 (테이블 상석에서)
};
/* 직원 사진 (대표님이 만든 사진, 배경 지움). 앉은 자세 세 가지(Sa 타자·S 무릎·Sb 턱괴기+커피).
   F2 는 웃는 얼굴이 따로 있는 사람만 다름. 나머지 표정(F3~F5)은 아직 없어서 F1 을 씀 */
const STAFF_PIC={E01:['F1','F2'],E02:['F1'],E03:['F1'],E04:['F1'],E05:['F1'],E06:['F1'],E07:['F1'],E08:['F1','F2'],E09:['F1','F2']};
Object.entries(STAFF_PIC).forEach(([id,fs])=>{
  // S1 일하기 = 두 손 앞으로(타자) · S2 = 처음 사진(무릎에 손) · S3 고민 = 턱 괴고 커피 · S4 쉬기 = 같은 그림
  IMAGES[`${id}-S1`]=`img/staff/${id}-Sa.webp`; IMAGES[`${id}-S2`]=`img/staff/${id}-S.webp`;
  IMAGES[`${id}-S3`]=`img/staff/${id}-Sb.webp`; IMAGES[`${id}-S4`]=`img/staff/${id}-Sb.webp`;
  ['T1','T2','T3'].forEach(p=>IMAGES[`${id}-${p}`]=`img/staff/${id}-T.webp`);
  ['F1','F2','F3','F4','F5'].forEach(f=>IMAGES[`${id}-${f}`]=`img/staff/${id}-${fs.includes(f)?f:'F1'}.jpg`);
});

const LOOKS={minimal:'미래형 미니멀',wood:'원목·식물',hanok:'모던 한옥',loft:'창고형 로프트'};
const LBL={g:'정상',y:'확인 필요',r:'문제',n:'오늘 일 없음'};
const SCENES={
  front:{name:'로비',code:'B-01',zone:'var(--accent)'},
  main:{name:'오피스',code:'M-02',zone:'var(--teal)'},
  boss:{name:'대표실',code:'B-06',zone:'var(--accent)'},
  meet:{name:'회의실',code:'B-07',zone:'var(--green)'}
};
const TEAMS={front:'안내',boss:'총괄',make:'제작',site:'사이트팀'};
/* ── 한 층 오피스(M-02) 자리. y = 책상 윗면 선, h = 앉은 사람 높이(장면 %). 책상이 허리 아래를 가림 */
const MAIN={
  // MAIN_BIG_3 사진에서 잰 자리. T = 카운터 윗면 선(그 아래는 카운터가 가림), y = 발끝, h = 사람 높이, z = 겹침 순서
  desks:[
    {x:33.4,T:67.4,h:35,z:60},{x:50.2,T:67.4,h:35,z:60},{x:67.4,T:67.4,h:35,z:60},   // 0~2 앞 카운터
    {x:41,T:48.3,h:17,z:30},{x:50.2,T:48.3,h:17,z:30},{x:59.6,T:48.3,h:17,z:30},     // 3~5 둘째 줄
    {x:43.3,T:43,h:12,z:20},{x:50.3,T:43,h:12,z:20},{x:57.2,T:43,h:12,z:20},         // 6~8 셋째 줄
    {x:12.5,y:55,h:17,z:35}],                                                       // 9 창가 바 스툴
  sofa:[{x:6.5,y:71,h:22,z:60},{x:13,y:71,h:22,z:60}],
  urgent:[{x:95,T:58.5,h:30,z:60},{x:84,y:80,h:43,z:62,stand:true}],
  spots:{aisle:{x:24,y:63},right:{x:76,y:62},boss:{x:69,y:50},coffee:{x:33,y:47}}
};
MAIN.desks.concat(MAIN.urgent).forEach(d=>{if(d.T!=null){d.desk=1;d.y=d.T+0.55*d.h}d.dy=0}); MAIN.sofa.forEach(d=>d.dy=0);
const standH=y=>Math.max(10,23.6+(y-57.7)*0.862);          // 오피스 안에서 서 있는 사람 높이 (멀수록 작게)
/* ── 대표실(1인칭): 대표 책상 너머로 직원이 와서 섬.  회의실(1인칭): 테이블 너머로 둘러섬 */
const BOSS1=IMAGES['B-06']?{visit:{x:44,y:114,h:96,z:4},door:{x:50.7,y:62,h:28.3,z:4}}:{visit:{x:50,y:97,h:74,z:4},door:{x:13,y:74,h:46,z:4}};
const MEET1=IMAGES['B-07']?[{x:50,y:59.5,h:24,z:3},{x:41,y:59,h:23,z:3},{x:59,y:59,h:23,z:3},{x:30,y:72,h:33,z:4},{x:70.5,y:72,h:33,z:4},{x:24,y:94,h:52,z:6},{x:77,y:94,h:52,z:6}]:[{x:50,y:68,h:36,z:4},{x:37,y:71,h:39,z:4},{x:63,y:71,h:39,z:4},{x:20,y:90,h:56,z:4},{x:80,y:90,h:56,z:4},{x:27,y:79,h:46,z:4},{x:73,y:79,h:46,z:4}];
const MEET_DOOR=IMAGES['B-07']?{x:73,y:61,h:22,z:3}:{x:94,y:68,h:44,z:4};
const photo=sc=>!!IMAGES[SCENES[sc].code];
let cam={k:1.3,x:45}; // 오피스 카메라: 확대 배수 · 좌우 위치(0 왼쪽 ~ 100 오른쪽)
const ZOOM={front:{k:1.16,ox:55,oy:62},get main(){return IMAGES['M-02']?{k:cam.k,ox:cam.x,oy:82}:null}};
const visitPt=()=>BOSS1.visit, doorPt=()=>BOSS1.door;
const POSE={g:['S1','일하기'],y:['S3','고민'],r:['S3','고민'],n:['S4','쉬기']};
const FACES={F1:'기본',F2:'웃음',F3:'곤란',F4:'놀람',F5:'미안'};

function defaults(){return{
  look:'minimal',codes:false,cap:3000,spent:1240,nextId:10,nextDoc:4,robot:'front',auto:{},
  staff:[
    {id:'E01',desk:1,name:'실장',team:'boss',seat:0,role:'총괄 · 전체를 대략',light:'g',brain:'똑똑함',now:'오늘 보고서 정리 중',nums:[['보고','3건'],['나눈 일','4개'],['결재 대기','3건']],last:'09:00 아침 브리핑',tasks:['오늘 일 나눠 주기','주간 보고서 만들기'],
     hi:'대표님, 상황판 보셨어요? 오늘 비용 1,240원(상한의 41%), 새 글 14개, 결재 3건, 확인할 것 3건이에요.',qa:[['오늘 전체 요약','오늘어디는 순조롭고, 알짜밈은 그림 2장이 실패했어요. SNS는 6시간째 소식이 없어요. 북사이트는 쉬는 날이에요.'],['오늘 뭐부터 할까?','1. 서류함의 밈 기안서 결재\n2. 온글 클라우드 확인\n3. 놀이책 공통 규칙표']]},
    {id:'E02',desk:0,name:'비서',team:'front',seat:0,role:'할 일 · 오늘 상황 안내',light:'g',brain:'빠름',now:'오늘 할 일 정리 완료',nums:[['오늘 할 일','3개'],['결재','3건'],['확인','3건']],last:'09:05 오늘 할 일 칠판 정리',tasks:['오늘 할 일 다시 정리','내일 아침 알림 준비'],
     hi:'어서 오세요 대표님! 오늘 할 일은 3개예요. 칠판에 적어 뒀어요. 돈 얘기는 옆에 경리한테 물어보세요!',qa:[['오늘 할 일','1. 대표실 서류함의 밈 기안서 결재\n2. 온글 클라우드 확인 (SNS 담당)\n3. 놀이책 공통 규칙표 (북 담당)'],['누구한테 물어봐?','돈은 옆의 경리, 그림은 제작 구역 디자이너, 사이트 글은 사이트팀이에요.']]},
    {id:'E03',desk:2,name:'경리',team:'front',seat:1,role:'비용 · 상한 · 보관함',light:'g',brain:'빠름',now:'오늘 비용 장부 정리 중',nums:[['오늘','1,240원'],['이번 달','$23.4'],['남은 오늘','1,760원']],last:'11:00 오늘 1,000원 넘음 알림',tasks:['이번 달 비용 정리','상한 바꾸기 (결재 올리기)'],
     hi:'오늘 1,240원, 이번 달 $23.4 썼어요. 여유 있어요.',qa:[['오늘 비용 자세히','오늘어디 AI 검색 560원 (800번)\n알짜밈 검수 520원\n메타 그림 160원 (11장)\n남은 오늘 한도: 1,760원'],['어디서 많이 써?','오늘어디 AI 검색이 이번 달의 52%예요.']]},
    {id:'E04',desk:3,name:'디자이너',team:'make',seat:0,role:'메타 그림 · 공용',light:'y',brain:'보통',now:'그림 부탁 1건 기다리는 중',nums:[['오늘 그림','11장'],['실패','2장'],['부탁 대기','1건']],last:'06:42 그림 9장 완성, 2장 실패',tasks:['실패한 그림 다시 만들기','새 그림 만들기'],
     hi:'오늘 11장 그렸고 2장이 실패했어요.',qa:[['왜 실패했어?','둘 다 사람 손 모양에서 검사에 걸렸어요.']]},
    {id:'E05',desk:9,name:'여행 담당',team:'site',seat:0,role:'오늘어디',light:'g',brain:'보통',now:'주말 축제 후보 살펴보는 중',nums:[['오늘 글','6개'],['축제','2건'],['AI 검색','800번']],last:'09:10 여행 코스 글 4개 게시',tasks:['이번 주말 축제 찾기','축제 모음 글 초안'],link:'https://claude.ai/chat/a080d4e2-a9c7-459f-a977-33cf668df424',
     hi:'오늘어디 순조로워요. 글 6개, 축제 2건 등록됐어요.',qa:[['다음 할 일은?','이번 주말 축제 글이 아직 없어요.']]},
    {id:'E06',desk:6,name:'밈 담당',team:'site',seat:1,role:'알짜밈',light:'r',brain:'보통',now:'그림 실패 2건 때문에 긴급석',nums:[['오늘 글','8개'],['대기 초안','3개'],['그림 실패','2']],last:'13:05 밈 기안서를 대표님 서류함에 올림',tasks:['오늘 뜨는 밈 찾기','실패한 글 그림 다시 부탁','대기 초안 정리'],link:'',
     hi:'그림 2장 실패해서 긴급석에 와 있었어요. 새 밈 기안서는 대표님 서류함에 올려 뒀어요!',qa:[['오늘 올릴 밈 있어?','"○○ 챌린지"가 오늘 많이 보여요. 기안서로 올려 뒀어요.']]},
    {id:'E07',desk:7,name:'북 담당',team:'site',seat:2,role:'북사이트 · 놀이책',light:'n',brain:'보통',now:'오늘 원고 없음 · 라운지',nums:[['오늘 원고','0'],['이번 주','2편'],['다음','규칙표']],last:'어제 22:40 놀이책 방향 문서 정리',tasks:['북사이트에 원고 초안 넣기'],link:'https://claude.ai/chat/fb4df049-8b66-4667-af42-225cf8ea2da3',
     hi:'오늘은 새 원고가 없어서 라운지에 있었어요.',qa:[['놀이책 어디까지?','1·2화 검수 끝, 다음은 공통 규칙표예요.']]},
    {id:'E08',desk:4,name:'SNS 담당',team:'site',seat:3,role:'후하린 SNS · 온글 클라우드',light:'y',brain:'보통',now:'온글 소식 6시간째 없음',nums:[['오늘 게시','0'],['마지막','어제 23시'],['끊김','6시간']],last:'13:20 온글 소식이 끊겼다고 알림',tasks:['게시 요청 (온글 창구 필요)'],link:'https://claude.ai/chat/1db31a6c-4f43-4e8b-be2b-8779a31a2fbb',
     hi:'온글 쪽 소식이 6시간째 없어요. 노란불이에요.',qa:[['왜 끊겼을까?','온글 서버가 멈췄거나 챗GPT에서 오늘 작업을 안 돌렸어요.']]},
    {id:'E09',desk:5,name:'검수원',team:'make',seat:1,role:'올리기 전 다른 눈으로 확인',light:'g',brain:'똑똑함',now:'밈 기안서 검수 끝',nums:[['오늘 검수','5건'],['돌려보냄','1건'],['대기','0']],last:'12:50 밈 기안서 검수 통과',tasks:['대기 글 검수','지난주 글 다시 보기'],link:'',
     hi:'오늘 5건 봤고 1건은 고쳐 달라고 돌려보냈어요.',qa:[['뭘 돌려보냈어?','알짜밈 글 하나가 출처 링크가 빠져 있었어요.']]}
  ],
  meeting:[],
  approve:[
    {no:'AO-1203-001',date:'12.03 13:05',who:'E06',title:'"○○ 챌린지" 밈 소개 글 게시',body:'오늘 SNS에서 많이 보이는 챌린지 밈 소개 글이에요. 유래, 퍼진 과정, 활용 예시를 담았어요.',attach:'글 1,200자 · 그림 2장',st:{실장:true}},
    {no:'AO-1203-002',date:'12.03 07:05',who:'E05',title:'이번 주말 축제 2건 등록 (보성·장흥)',body:'공식 누리집 2곳에서 날짜와 장소를 확인했어요. 오늘어디 축제 목록에 올릴게요.',attach:'출처 링크 2개',st:{실장:true}},
    {no:'AO-1203-003',date:'12.03 11:02',who:'E03',title:'하루 비용 상한 3,000원 → 4,000원',body:'이번 주에 상한에 3번 닿을 뻔했어요. 오늘어디 검색이 늘어서예요.',attach:'이번 주 비용 표',st:{실장:false}}
  ],
  feed:[['13:20','E08','온글 소식이 끊김 (확인 필요)'],['13:05','E06','밈 기안서를 서류함에 올림'],['11:00','E03','오늘 비용 1,000원 넘음'],['09:10','E05','여행 코스 글 4개 게시'],['09:05','E02','오늘 할 일 칠판 정리'],['07:05','E05','오늘어디 축제 2건 등록'],['06:42','E04','그림 9장 완성, 2장 실패'],['06:30','E06','예약 작업이 글 5개 올림']],
  arch:[['12.03','E06','글','다이소 꿀템 5'],['12.03','E04','그림','킹받네 대표 그림'],['12.03','E05','글','담양 하루 코스'],['12.02','E01','보고서','11월 마지막 주 주간 보고'],['12.02','E05','글','겨울 빛축제 모음'],['12.01','E04','그림','순천 1박2일 표지']],
  todo:[['대표실 서류함의 밈 기안서 결재','boss'],['온글 클라우드 확인','E08'],['놀이책 공통 규칙표','E07']],
  logs:{}
}}
const KEY='huhassi-office-proto-v8';
let D; try{D=JSON.parse(localStorage.getItem(KEY))}catch(e){D=null}
if(!D||!D.staff)D=defaults();
D.logs={};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}};

let scene='front',monFor=null,sel=null,visitor=null,page=0,mood='F1';
const $=s=>document.querySelector(s);
const stage=$('#stage'),viewport=$('#viewport');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const won=n=>n.toLocaleString('ko-KR')+'원';
const jo=(w,a,b)=>{w=String(w);const c=w.charCodeAt(w.length-1);return w+((c>=0xAC00&&c<=0xD7A3&&(c-0xAC00)%28===0)?b:a)};
const reduce=matchMedia('(prefers-reduced-motion: reduce)'), narrow=matchMedia('(max-width:760px)');
const peek=el=>{if(narrow.matches)requestAnimationFrame(()=>{const r=el.getBoundingClientRect();if(r.bottom>innerHeight)scrollBy({top:Math.min(r.top-60,r.bottom-innerHeight+12),behavior:reduce.matches?'auto':'smooth'})})};
const S=id=>D.staff.find(s=>s.id===id);
const trouble=()=>D.staff.filter(s=>s.light==='r'||s.light==='y');
const dot=l=>`<i class="dot ${l}"></i>`;

/* 직원이 지금 어디 있나: 빨강 → 긴급석, 회색 → 라운지 소파, 호출 → 대표실 가운데, 나머지 → 자기 책상 */
function where(s){
  if(s.id===visitor) return{sc:'boss',...visitPt(),stand:true};
  const mi=(D.meeting||[]).indexOf(s.id);
  if(mi>=0) return{sc:'meet',...MEET1[mi%MEET1.length],stand:true};
  if(s.light==='r'){const i=D.staff.filter(z=>z.light==='r').indexOf(s);return{sc:'main',...MAIN.urgent[i%MAIN.urgent.length],spot:'urgent'}}
  if(s.light==='n'){const i=D.staff.filter(z=>z.light==='n').indexOf(s);return{sc:'main',...MAIN.sofa[i%MAIN.sofa.length],spot:'sofa'}}
  return{sc:'main',...(MAIN.desks[s.desk]||MAIN.desks[0])};
}
const here=sc=>D.staff.filter(s=>where(s).sc===sc);

/* ───────── 그림 자리표시 ───────── */
const SIL_SEAT=`<svg viewBox="0 0 120 160" aria-hidden="true"><circle cx="60" cy="46" r="21" fill="currentColor" opacity=".6"/><path d="M18 160c0-48 18-86 42-86s42 38 42 86z" fill="currentColor" opacity=".5"/></svg>`;
const SIL_STAND=`<svg viewBox="0 0 90 200" aria-hidden="true"><circle cx="45" cy="26" r="17" fill="currentColor" opacity=".62"/><path d="M18 108c0-40 10-62 27-62s27 22 27 62l-6 2-3 86h-12l-3-60-3 60H33l-3-86z" fill="currentColor" opacity=".52"/></svg>`;
const SIL_FACE=`<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="24" r="12" fill="currentColor"/><path d="M8 58c2-14 11-21 22-21s20 7 22 21z" fill="currentColor"/></svg>`;
const SIL_ROBOT=`<svg viewBox="0 0 60 80" aria-hidden="true"><rect x="10" y="20" width="40" height="52" rx="12" fill="#fff" stroke="#9aa0a6" stroke-width="2"/><rect x="16" y="28" width="28" height="12" rx="6" fill="#2b2f33"/><circle cx="24" cy="34" r="2" fill="#7fe0ff"/><circle cx="36" cy="34" r="2" fill="#7fe0ff"/><rect x="14" y="10" width="32" height="10" rx="3" fill="#e9e6df" stroke="#9aa0a6"/><circle cx="20" cy="74" r="4" fill="#555"/><circle cx="40" cy="74" r="4" fill="#555"/></svg>`;
const img=(code,fb)=>IMAGES[code]?`<img src="${esc(IMAGES[code])}" alt="">`:fb;
const face=(s,f='F1')=>{const c=`${s.id}-${f}`;return`<div class="face">${img(c,SIL_FACE)}<span class="fcode">${c}</span></div>`};

/* ───────── 장면 그리기 ───────── */
const P=(x,y,w,h)=>`left:${x}%;top:${y}%;width:${w}%;height:${h}%`;
const deco=(cls,x,y,w,h,front)=>`<div class="deco ${cls}${front?' front':''}" style="${P(x,y,w,h)}"></div>`;
const obj=(cls,act,arg,x,y,w,h,inner,label)=>`<button class="obj ${cls}" style="${P(x,y,w,h)}" data-act="${act}" ${arg!=null?`data-arg="${arg}"`:''} aria-label="${esc(label)}">${inner}</button>`;
const desk=(x,y,on)=>deco('d-desk',x-8,y,16,15,true)+deco('d-mon'+(on?' on':''),x+1,y-9,7,9.5,true);
const robot=(x,y)=>`<div class="robot" id="robot" style="left:${x}%;top:${y}%">${img('R-01',SIL_ROBOT)}<span class="code">R-01 로봇</span></div>`;

function figHTML(s,w){
  const stand=!!w.stand, pose=stand?['T1','정면']:(s.light==='g'&&['E02','E05','E08'].includes(s.id)?['S2','일하기']:POSE[s.light]), code=`${s.id}-${pose[0]}`;
  const isSel=sel===s.id||monFor===s.id, real=!!IMAGES[code];
  const h=w.h||(stand?54:30), top=w.y+(stand?0:(w.dy??6));
  return `<button class="fig${stand?' stand':' breathe'}${real?' real':''}${w.desk&&!stand?' desk':''}${isSel?' sel':''}" ${s.id===visitor?'id="visitor"':''} style="left:${w.x}%;top:${top}%;height:${h}%${w.z?`;z-index:${w.z}`:''}" data-act="staff" data-arg="${s.id}" aria-label="${esc(s.name)} · ${LBL[s.light]}">
   <span class="shadow"></span><span class="body">${img(code,stand?SIL_STAND:SIL_SEAT)}</span>
   <span class="tag">${dot(s.light)}${esc(s.name)}</span><span class="code">${code} ${pose[1]}</span></button>`;
}
const staffIn=sc=>here(sc).map(s=>figHTML(s,where(s))).join('');
function bgHTML(){
  const Z=SCENES[scene];
  return `<div class="bg look-${D.look}">${IMAGES[Z.code]?img(Z.code,''):'<div class="wall"></div><div class="floor"></div><div class="zone-band"></div>'}</div>
   <div class="bg-tag"><b>${Z.code}</b> ${Z.name} 빈 배경 · 16:9 · ${LOOKS[D.look]}</div>`;
}
/* 그림이 오기 전 자리표시 배경 (선만 있는 평면도 느낌). 실사 그림이 오면 IMAGES 에 번호만 넣으면 바뀜 */
const PLACE={
 main:`<svg viewBox="0 0 1600 900" preserveAspectRatio="none" class="ph-svg"><defs>
  <linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F7F5F0"/><stop offset="1" stop-color="#ECE7DE"/></linearGradient>
  <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCCDB4"/><stop offset="1" stop-color="#EADFCB"/></linearGradient>
  <linearGradient id="sun" x1="0" y1="0" x2="1" y2=".6"><stop offset="0" stop-color="#FFF6DF" stop-opacity=".75"/><stop offset=".55" stop-color="#FFF6DF" stop-opacity="0"/></linearGradient>
  <linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#D8EAF0"/><stop offset="1" stop-color="#EEF5F0"/></linearGradient>
  <radialGradient id="lamp" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#FFE9B8" stop-opacity=".55"/><stop offset="1" stop-color="#FFE9B8" stop-opacity="0"/></radialGradient></defs>
 <rect width="1600" height="900" fill="url(#wl)"/>
 <rect width="1600" height="70" fill="#FBFAF7"/><path d="M0 70H1600" stroke="#E2DCD0" stroke-width="3"/>
 <path d="M300 34H1300" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M300 34H1300" stroke="#F2D9A8" stroke-width="2" opacity=".7"/>
 <!-- 바닥: 밝은 원목, 원근 줄 -->
 <path d="M0 440H1600V900H0Z" fill="url(#fl)"/>
 <g stroke="#CDBB9C" stroke-width="1.6" opacity=".55"><path d="M160 440L-1200 900"/><path d="M214 440L-1030 900"/><path d="M269 440L-860 900"/><path d="M323 440L-690 900"/><path d="M378 440L-520 900"/><path d="M432 440L-350 900"/><path d="M486 440L-180 900"/><path d="M541 440L-10 900"/><path d="M595 440L160 900"/><path d="M650 440L330 900"/><path d="M704 440L500 900"/><path d="M758 440L670 900"/><path d="M813 440L840 900"/><path d="M867 440L1010 900"/><path d="M922 440L1180 900"/><path d="M976 440L1350 900"/><path d="M1030 440L1520 900"/><path d="M1085 440L1690 900"/><path d="M1139 440L1860 900"/><path d="M1194 440L2030 900"/><path d="M1248 440L2200 900"/><path d="M1302 440L2370 900"/><path d="M1357 440L2540 900"/><path d="M1411 440L2710 900"/><path d="M1466 440L2880 900"/></g>
 <path d="M0 440H1600" stroke="#D6CBB8" stroke-width="4"/>
 <!-- 왼쪽 통창 -->
 <path d="M0 0L110 70V452L0 560Z" fill="url(#win)"/><path d="M0 0L110 70V452L0 560Z" fill="none" stroke="#C7D3D6" stroke-width="4"/>
 <path d="M36 23V523M73 47V488" stroke="#fff" stroke-width="5"/><path d="M8 300L100 270" stroke="#fff" stroke-width="4" opacity=".7"/>
 <g fill="#9FBFA6" opacity=".7"><circle cx="40" cy="360" r="38"/><circle cx="78" cy="330" r="30"/><circle cx="20" cy="410" r="30"/></g>
 <path d="M0 560L110 452 600 452 0 900Z" fill="url(#sun)"/>
 <!-- 커피바 (뒤 왼쪽) -->
 <rect x="150" y="150" width="210" height="10" rx="3" fill="#B98E62"/><rect x="150" y="215" width="210" height="10" rx="3" fill="#B98E62"/>
 <g fill="#fff" stroke="#BDB5A8" stroke-width="2"><rect x="165" y="125" width="20" height="25" rx="3"/><rect x="195" y="128" width="20" height="22" rx="3"/><rect x="300" y="190" width="18" height="25" rx="3"/><rect x="326" y="194" width="18" height="21" rx="3"/></g>
 <g fill="#5E8E6A"><circle cx="250" cy="128" r="18"/><circle cx="236" cy="138" r="13"/><circle cx="265" cy="140" r="13"/></g><rect x="236" y="138" width="28" height="12" fill="#D9CFC2"/>
 <rect x="140" y="310" width="230" height="16" rx="4" fill="#C49A6C"/><rect x="146" y="326" width="218" height="114" fill="#F7F4EE" stroke="#DED6C8" stroke-width="3"/>
 <path d="M178 326V440M215 326V440M252 326V440M289 326V440M326 326V440" stroke="#E6DFD3" stroke-width="3"/>
 <rect x="168" y="252" width="66" height="58" rx="8" fill="#3A3F44"/><rect x="178" y="262" width="46" height="16" rx="4" fill="#C9CDD0"/><circle cx="190" cy="294" r="5" fill="#E85D3F"/>
 <rect x="252" y="282" width="28" height="28" rx="4" fill="#E7E1D6" stroke="#BDB5A8" stroke-width="2"/><rect x="290" y="274" width="44" height="36" rx="6" fill="#2F5D50"/>
 <path d="M255 0V95" stroke="#9a8f80" stroke-width="2"/><path d="M232 95h46l-8 26h-30z" fill="#E9C98E"/><ellipse cx="255" cy="200" rx="90" ry="120" fill="url(#lamp)"/>
 <!-- 벽 선반·액자 (보드 아래·사이) -->
 <rect x="470" y="380" width="150" height="8" rx="2" fill="#B98E62"/><g fill="#E85D3F" opacity=".85"><rect x="482" y="352" width="10" height="28"/></g><g fill="#2F5D50"><rect x="496" y="356" width="9" height="24"/></g><rect x="509" y="350" width="11" height="30" fill="#D9CFC2"/>
 <g fill="#6E9A74"><circle cx="590" cy="362" r="16"/><circle cx="604" cy="370" r="11"/></g><rect x="580" y="368" width="22" height="12" fill="#fff" stroke="#CFC6B6"/>
 <!-- 큰 화분들 -->
 <g><rect x="1010" y="380" width="44" height="60" rx="8" fill="#F1ECE3" stroke="#D2C8B8" stroke-width="2"/><g fill="#4F7F5B"><ellipse cx="1032" cy="330" rx="40" ry="58"/><ellipse cx="1004" cy="352" rx="22" ry="34" fill="#6E9A74"/><ellipse cx="1060" cy="350" rx="22" ry="36" fill="#6E9A74"/></g></g>
 <g><rect x="1500" y="740" width="70" height="95" rx="10" fill="#F1ECE3" stroke="#D2C8B8" stroke-width="2"/><g fill="#4F7F5B"><ellipse cx="1535" cy="650" rx="60" ry="100"/><ellipse cx="1490" cy="690" rx="34" ry="60" fill="#6E9A74"/><ellipse cx="1580" cy="680" rx="30" ry="64" fill="#6E9A74"/></g></g>
 <!-- 펜던트 조명 (공용 테이블 위) -->
 <g stroke="#9a8f80" stroke-width="2"><path d="M690 70V200M820 70V200M950 70V200"/></g>
 <g fill="#2F3438"><path d="M668 200h44l-8 20h-28z"/><path d="M798 200h44l-8 20h-28z"/><path d="M928 200h44l-8 20h-28z"/></g>
 <ellipse cx="690" cy="300" rx="80" ry="110" fill="url(#lamp)"/><ellipse cx="820" cy="300" rx="80" ry="110" fill="url(#lamp)"/><ellipse cx="950" cy="300" rx="80" ry="110" fill="url(#lamp)"/>
 <!-- 라운지 러그 · 플로어 조명 -->
 <ellipse cx="260" cy="850" rx="290" ry="70" fill="#E3D4BE" stroke="#D1BFA4" stroke-width="3"/>
 <path d="M440 860V620" stroke="#2F3438" stroke-width="5"/><path d="M440 620q0-40 50-60" stroke="#2F3438" stroke-width="5" fill="none"/><path d="M470 548h50l-6 24h-38z" fill="#E9C98E"/><ellipse cx="495" cy="640" rx="70" ry="90" fill="url(#lamp)"/>
 <!-- 긴급석 바닥 표시 -->
 <path d="M1210 905L1250 790H1560L1600 905Z" fill="#F7E3DC" opacity=".8"/>
</svg>`,
 boss:`<svg viewBox="0 0 160 90" preserveAspectRatio="none" class="ph-svg"><rect width="160" height="90" fill="#F3F0E9"/><path d="M0 58 L160 58 L160 90 L0 90Z" fill="#E9E4DA"/>
  <rect x="104" y="6" width="54" height="50" fill="#E4EEF2" stroke="#C9D7DB" stroke-width=".5"/><path d="M122 6v50M140 6v50" stroke="#fff" stroke-width=".6"/>
  <rect x="12" y="20" width="18" height="42" fill="#E7E1D6" stroke="#CFC6B6" stroke-width=".5"/><circle cx="27" cy="42" r=".8" fill="#9b8f7c"/></svg>`,
 meet:`<svg viewBox="0 0 160 90" preserveAspectRatio="none" class="ph-svg"><rect width="160" height="90" fill="#F3F0E9"/><path d="M0 52 L160 52 L160 90 L0 90Z" fill="#E9E4DA"/>
  <rect x="146" y="20" width="12" height="36" fill="#E7E1D6" stroke="#CFC6B6" stroke-width=".5"/></svg>`
};
function bgHTML(){
  const Z=SCENES[scene];
  return `<div class="bg look-${D.look}">${IMAGES[Z.code]?img(Z.code,''):(PLACE[scene]||'')}</div>
   <div class="bg-tag"><b>${Z.code}</b> ${Z.name} ${IMAGES[Z.code]?'':'· 구조 스케치 (그림 없이 코드로 그림)'}</div>`;
}
const deskFront=(d,w,dd)=>`<div class="deco d-desk front" style="${P(d.x-w/2,d.y,w,dd)}"></div><div class="deco d-mon front" style="${P(d.x+w*0.12,d.y-dd*0.85,w*0.32,dd*0.85)}"></div>`;

/* 가구: 사람 앞을 가리는 것만 따로 그림 (z 로 앞뒤 정함) */
const FURN=(x,y,w,h,z,inner,vb='0 0 100 100')=>`<div class="deco furn" style="${P(x,y,w,h)};z-index:${z}"><svg viewBox="${vb}" preserveAspectRatio="none" width="100%" height="100%">${inner}</svg></div>`;
const LAP=(cx)=>`<path d="M${cx-6} 8 L${cx+6} 8 L${cx+5} 0 L${cx-5} 0Z" fill="#C9CDD0" stroke="#9CA3A8" stroke-width=".6"/><circle cx="${cx}" cy="4" r="1" fill="#fff"/>`;
function mainFurniture(){
  let h='';
  // 창가 바 테이블 (높은 원목 상판 + 하얀 몸통)
  h+=FURN(3.5,52,21,13,31,`<path d="M0 6H100V12H0Z" fill="#C49A6C"/><rect x="3" y="12" width="94" height="88" fill="#F7F4EE" stroke="#DED6C8"/><path d="M20 12V100M40 12V100M60 12V100M80 12V100" stroke="#E8E1D5"/>${LAP(28)}${LAP(64)}`);
  // 공용 롱테이블
  h+=FURN(37,48.6,28,8,21,`<path d="M3 24H97L100 46H0Z" fill="#D9B98F"/><path d="M0 46H100V56H0Z" fill="#B98E62"/><path d="M6 56V100M94 56V100" stroke="#3A3F44" stroke-width="2.4"/>${LAP(21.5)}${LAP(50)}${LAP(78.5)}`);
  // 원탁
  h+=FURN(24,59,19,12,41,`<ellipse cx="50" cy="26" rx="49" ry="14" fill="#F4EFE6" stroke="#D8CDBB"/><ellipse cx="50" cy="30" rx="49" ry="12" fill="none" stroke="#C49A6C" stroke-width="2"/><rect x="46" y="38" width="8" height="52" fill="#3A3F44"/><ellipse cx="50" cy="94" rx="20" ry="5" fill="#3A3F44"/>${LAP(26)}${LAP(71)}`);
  // 1인 자리 (모니터 뒷면 + 화분)
  h+=FURN(64,52,16,19,41,`<rect x="52" y="10" width="34" height="30" rx="3" fill="#D9D6D0" stroke="#B9B3A8"/><rect x="66" y="40" width="6" height="12" fill="#B9B3A8"/><path d="M0 52H100V60H0Z" fill="#F7F4EE" stroke="#DED6C8"/><rect x="2" y="60" width="96" height="40" fill="#EDE8DF" stroke="#DED6C8"/><rect x="8" y="30" width="12" height="22" rx="2" fill="#fff" stroke="#CFC6B6"/><ellipse cx="14" cy="26" rx="10" ry="12" fill="#6E9A74"/>`);
  // 앞 테이블 (가까워서 큼)
  h+=FURN(39,75.5,23,15,61,`<path d="M0 10H100V22H0Z" fill="#D9B98F"/><rect x="2" y="22" width="96" height="78" fill="#F7F4EE" stroke="#DED6C8"/><path d="M50 22V100" stroke="#E8E1D5"/><g transform="translate(0,2)">${LAP(30)}${LAP(69)}</g>`);
  // 라운지 소파 (등받이는 사람 뒤, 앉는 면은 앞)
  h+=FURN(3,74,26,15,55,`<rect x="0" y="0" width="100" height="70" rx="12" fill="#2F5D50"/><rect x="0" y="0" width="100" height="70" rx="12" fill="none" stroke="#244A40" stroke-width="2"/>`);
  h+=FURN(2,86,28,9,65,`<rect x="0" y="0" width="100" height="60" rx="10" fill="#3C6E60"/><rect x="0" y="0" width="12" height="100" rx="5" fill="#2F5D50"/><rect x="88" y="0" width="12" height="100" rx="5" fill="#2F5D50"/>`);
  h+=FURN(9,93,15,5,66,`<ellipse cx="50" cy="40" rx="50" ry="40" fill="#C49A6C"/><ellipse cx="50" cy="34" rx="46" ry="30" fill="#D9B98F"/><rect x="30" y="18" width="10" height="12" fill="#fff"/>`);
  // 긴급석 (줄무늬 책상 + 빨간 경광등)
  h+=FURN(78,72,19,18,61,`<path d="M0 12H100V22H0Z" fill="#F7F4EE" stroke="#DED6C8"/><rect x="2" y="22" width="96" height="78" fill="#EFEAE2" stroke="#DED6C8"/><rect x="2" y="30" width="96" height="9" fill="url(#hz)"/><defs><pattern id="hz" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="10" fill="#F2C230"/><rect x="5" width="5" height="10" fill="#23272b"/></pattern></defs><rect x="82" y="0" width="8" height="12" rx="3" fill="#E85D3F"/>`);
  return h;
}

/* 실사 오픈 오피스 (MAIN_FREE_1). 탁자·노트북·의자가 사람 앞을 가리도록 사진 조각(cut)을 z 순서대로 덮음 */
function mainPhoto(){
  const n=D.approve.length,pct=Math.min(100,D.spent/D.cap*100),src=esc(IMAGES['M-02']);
  const cut=(z,t,r,b,l)=>`<div class="cut" style="z-index:${z};background-image:url('${src}');clip-path:inset(${t}% ${r}% ${b}% ${l}%)"></div>`;
  let h='<div class="iso photo">'+bgHTML();
  h+=obj('white','team','all',43.6,29.5,7.3,7.5,`<div class="in" style="padding:5%;font-size:clamp(5px,.45vw,8px);line-height:1.2"><h4>팀 칠판</h4>${D.staff.slice(0,6).map(s=>`<div class="ln">${dot(s.light)}${esc(s.name)}</div>`).join('')}</div>`,'팀 칠판 (직원 전체)');
  h+=obj('cork','news',null,51.4,29.5,4.9,7.5,`<div class="in" style="padding:6%;font-size:clamp(5px,.45vw,8px)"><h4>소식</h4>${D.feed.slice(0,2).map(([t])=>`<span class="note">${t}</span>`).join('')}</div>`,'게시판 오늘 소식');
  h+=obj('ledger','jump','E03',56.7,29.5,3,7.5,`<div class="in" style="padding:6%;font-size:clamp(5px,.45vw,8px)"><h4>장부</h4><div class="bar"><i style="width:${pct}%"></i></div></div>`,'경리 장부');
  h+=obj('door','settings',null,37.6,29,3.8,12,'<span class="sign">관리실</span>','관리실 · 설정');
  h+=obj('plain coffeebar','coffee',null,29.8,30,7.2,15,'','커피바');
  h+=obj('glassroom photo-glass','go','boss',67.5,26,9.5,22,`<span class="sign">대표실${n?` · 결재 ${n}`:''}</span>`,'대표실로');
  h+=obj('glassroom photo-glass','meetAsk',null,77.5,24,18.5,34,`<span class="sign">회의실</span>`,'회의실 · 회의 열기');
  h+=`<span class="label" style="left:29.8%;top:26.5%">커피바</span><span class="label" style="left:2%;top:50%">라운지</span><span class="label red" style="left:89%;top:52%">긴급석</span>`;
  h+=staffIn('main');
  h+=cut(25,42.8,38.8,52.5,39.3);                                                      // 셋째 줄 카운터
  h+=cut(35,48.2,33.8,40,34.2)+cut(35,45.8,58.3,51.6,38.6)+cut(35,45.8,48.1,51.6,48.7)+cut(35,45.8,38.1,51.6,58);  // 둘째 줄 카운터 · 노트북
  h+=cut(70,66.8,18.4,8,18.9)+cut(70,63.8,65.3,29.8,28.4)+cut(70,63.8,47.1,29.8,47.5)+cut(70,63.8,27.7,29.8,65.9); // 앞 카운터 · 노트북
  h+=cut(70,57.3,0,13,88.6)+cut(70,54.5,8,41.5,90.2)+cut(65,65,90.5,25,0);             // 긴급석 · 경광등 · 라운지 낮은 탁자
  // 앉은 사람 앞 책상 위 그림자 (사람과 책상이 붙어 보이게)
  here('main').forEach(s=>{const w=where(s);if(!w.desk||w.stand)return;const fw=w.h*0.667*768/1376*0.62;
    h+=`<div class="deskshade" style="left:${w.x}%;top:${w.T-0.3}%;width:${fw}%;height:${w.h*0.07}%;z-index:${w.z+11}"></div>`});
  return h+'</div>';
}
function bossPhoto(){
  const n=D.approve.length,src=esc(IMAGES['B-06']);
  const cut=(t,r,b,l)=>`<div class="cut" style="z-index:5;background-image:url('${src}');clip-path:inset(${t}% ${r}% ${b}% ${l}%)"></div>`;
  let h='<div class="iso photo">'+bgHTML();
  h+=staffIn('boss');
  h+=cut(75,0,0,0)+cut(48,0,25,90);              // 대표 책상 · 오른쪽 모니터 (직원 앞)
  h+=obj('screen onmon','team','all',90.4,48.5,9.4,26,`<div class="in" style="padding:6%;font-size:clamp(6px,.65vw,10px)"><h4>상황판</h4><div class="row"><span>비용</span><b>${won(D.spent)}</b></div><div class="row"><span>결재</span><b>${n}건</b></div><div class="row"><span>확인</span><b>${trouble().length}건</b></div></div>`,'실장 상황판 (직원 전체)');
  h+=obj('tray photo-tray','approve',null,71,72.5,14.5,10,`<span>결재함 · ${n}</span>`,'대표 결재함 (서류함)');
  h+=obj('tray photo-tray','intercom',null,12,80,11,8,'<span>인터폰</span>','인터폰');
  h+=`<span class="nameplate">대표</span>`;
  return h+'</div>';
}
function meetPhoto(){
  const ppl=(D.meeting||[]).map(S).filter(Boolean),src=esc(IMAGES['B-07']);
  const cp=(poly)=>`<div class="cut" style="z-index:5;background-image:url('${src}');clip-path:polygon(${poly})"></div>`;
  const ci=(t,r,b,l,z=5)=>`<div class="cut" style="z-index:${z};background-image:url('${src}');clip-path:inset(${t}% ${r}% ${b}% ${l}%)"></div>`;
  let h='<div class="iso photo">'+bgHTML();
  h+=`<div class="obj screen onmon" style="${P(42.8,36.8,14.8,14.8)};pointer-events:none"><div class="in" style="padding:5% 6%;font-size:clamp(6px,.65vw,10px)"><h4>회의 안건 · 오늘</h4>${ppl.length?ppl.slice(0,5).map(s=>`<div class="row"><span>${dot(s.light)} ${esc(s.name)}</span></div>`).join(''):'<div class="row"><span>아직 아무도 없어요</span></div>'}</div></div>`;
  h+=staffIn('meet');
  h+=cp('44.3% 55.2%,56.2% 55.2%,63.7% 68%,63.7% 98%,36.3% 98%,36.3% 68%');
  h+=cp('42% 53.3%,44.6% 54.5%,36.5% 68%,36.5% 93%,32% 93%,33.6% 62%,38% 57%')+cp('56% 53.3%,58.4% 53.3%,64% 59%,66.5% 62.5%,68% 92.5%,63.5% 92.5%,63.5% 68%,55.8% 55.2%');
  h+=`<span class="nameplate">대표</span>`;
  return h+'</div>';
}
const DRAW={
 front(){ // 로비: 사람 없이 입구. 문을 누르면 오피스로
  const f=D.feed.slice(0,2), left=D.cap-D.spent, pct=Math.min(100,D.spent/D.cap*100);
  return frontPhoto(f,left,pct);
 },
 main(){
  if(photo('main')) return mainPhoto();
  const n=D.approve.length,pct=Math.min(100,D.spent/D.cap*100);
  let h='<div class="iso">'+bgHTML();
  // 뒷벽: 관리실 문 · 팀 칠판 · 게시판 · 경리 장부 · 유리방 둘
  h+=obj('mgmt','settings',null,23.5,24,5.5,25,'<span class="sign">관리실</span>','관리실 · 설정');
  h+=obj('white','team','all',30,13,14,22,`<div class="in"><h4>팀 칠판</h4>${D.staff.slice(0,9).map(s=>`<div class="ln">${dot(s.light)}${esc(s.name)}<small>${esc(s.nums[0][1])}</small></div>`).join('')}</div>`,'팀 칠판 (직원 전체)');
  h+=obj('cork','news',null,45,14,9.5,17,`<div class="in"><h4>게시판</h4>${D.feed.slice(0,2).map(([t,,x])=>`<span class="note">${t} ${esc(x)}</span>`).join('')}</div>`,'게시판 오늘 소식');
  h+=obj('ledger','jump','E03',55,14.5,9,15,`<div class="in"><h4>경리 장부</h4><div class="row"><span>오늘</span><b>${won(D.spent)}</b></div><div class="bar"><i style="width:${pct}%"></i></div></div>`,'경리 장부');
  h+=obj('glassroom','go','boss',67,8,15,40.5,`<span class="sign">대표실${n?` · 결재 ${n}`:''}</span>`,'대표실로');
  h+=obj('glassroom','meetAsk',null,82.5,8,16.5,40.5,`<span class="sign">회의실</span>`,'회의실 · 회의 열기');
  h+=obj('plain coffeebar','coffee',null,9,14,14,35,'','커피바');
  h+=`<span class="label" style="left:10.5%;top:12%">커피바</span><span class="label" style="left:3%;top:70%">라운지</span><span class="label red" style="left:86%;top:91%">긴급석</span>`;
  h+=mainFurniture();
  h+=staffIn('main');
  return h+'</div>';
 },
 boss(){ // 1인칭: 대표 자리에 앉아서 봄
  if(photo('boss')) return bossPhoto();
  const n=D.approve.length;
  let h=bgHTML();
  h+=obj('screen','team','all',36,7,30,26,`<div class="in"><h4>실장 상황판 · 오늘</h4><div class="row"><span>오늘 비용</span><b>${won(D.spent)} / ${D.cap.toLocaleString()}</b></div><div class="row"><span>결재 기다림</span><b>${n}건</b></div><div class="row"><span>확인 필요</span><b>${trouble().length}건</b></div></div>`,'실장 상황판 (직원 전체)');
  h+=staffIn('boss');
  h+=`<div class="deco boss-desk front"></div>`;
  h+=obj('tray','approve',null,8,83,18,13,`<span>결재함 · ${n}</span>`,'대표 결재함 (서류함)');
  h+=obj('phone','intercom',null,78,82,13,13,'<span>인터폰</span>','인터폰');
  h+=`<span class="nameplate">대표</span>`;
  return h;
 },
 meet(){ // 1인칭: 회의 테이블 상석에서 봄
  if(photo('meet')) return meetPhoto();
  const ppl=(D.meeting||[]).map(S).filter(Boolean);
  let h=bgHTML();
  h+=`<div class="obj screen" style="${P(34,8,32,26)};pointer-events:none"><div class="in"><h4>회의 안건 · 오늘</h4>${ppl.length?ppl.map(s=>`<div class="row"><span>${dot(s.light)} ${esc(s.name)}</span><b>${esc(s.now.slice(0,16))}</b></div>`).join(''):'<div class="row"><span>아직 아무도 없어요</span></div>'}</div></div>`;
  h+=staffIn('meet');
  h+=`<div class="deco meet-table front"></div>`;
  h+=`<span class="nameplate">대표</span>`;
  return h;
 }
};
function frontPhoto(f,left,pct){
  const src=esc(IMAGES['B-01']);
  const cut=(t,r,b,l)=>`<div class="cut" style="background-image:url('${src}');clip-path:inset(${t}% ${r}% ${b}% ${l}%)"></div>`;
  let h=`<div class="photo">`+bgHTML();
  h+=obj('cork','news',null,19.8,27.1,16.3,19.8,`<div class="in" style="padding:6% 8%"><h4>게시판 · 오늘 소식</h4>${f.map(([t,,x])=>`<span class="note">${t} ${esc(x)}</span>`).join('')}</div>`,'게시판 오늘 소식');
  h+=`<div class="photo-sign" style="${P(42.9,19,14.2,6.1)}">AI 오피스</div>`;
  h+=obj('door','go','main',40.2,27.3,19.5,36.5,`<span class="sign big">들어가기 →</span>`,'오피스로 들어가기');
  h+=obj('ledger','jump','E03',64.2,27.4,15.9,19.2,`<div class="in" style="padding:6% 8%"><h4>경리 장부 · 오늘</h4><div class="row"><span>비용</span><b>${won(D.spent)}</b></div><div class="bar"><i style="width:${pct}%"></i></div><div class="row"><span>남은 한도</span><b>${won(Math.max(0,left))}</b></div></div>`,'경리 장부');
  h+=obj('cab','archive',null,84.2,5.2,11.2,83,`<span class="sign">보관함 · ${D.arch.length}</span>`,'서류 캐비닛 보관함');
  h+=obj('chalk','todo',null,12.1,50.4,12.3,14.6,`<div class="in" style="padding:5% 7%;font-size:clamp(7px,.85vw,12px)"><h4>오늘 할 일</h4>${D.todo.map(([t],i)=>`<div>${i+1}. ${esc(t.replace('대표실 서류함의 ',''))}</div>`).join('')}</div>`,'오늘 할 일 칠판');
  // 로비는 사람 없이 입구만
  return h+`</div>`;
}
/* ───────── 표지판 · 비서 · 안내 ───────── */
function plaque(){
  const p=$('#plaque'); p.className='plaque';
  p.innerHTML=scene==='front'?`<button data-act="go" data-arg="main">오피스로 들어가기 →</button><button class="here" disabled>로비</button>`
   :scene==='main'?`<button data-act="go" data-arg="front">← 로비</button><button class="here" disabled>오피스</button>`
   :`<button data-act="${scene==='meet'?'meetEnd':'go'}" data-arg="main">← 오피스로</button><button class="here" disabled>${SCENES[scene].name}</button>`;
}
function buddyText(){
  const r=D.staff.filter(s=>s.light==='r'), a=D.approve.length;
  const T={
    front:()=>'어서 오세요 대표님! 문을 누르면 오피스로 들어가요.',
    main:()=>r.length?`${jo(r[0].name,'이','가')} 긴급석(오른쪽 앞)에 있어요. 먼저 봐 주세요. 결재는 대표실에 ${a}장이에요.`:`다들 자리에 있어요. 결재는 대표실에 ${a}장이에요.`,
    boss:()=>a?`책상 위 결재함에 ${a}장 있어요. 인터폰으로 직원을 부를 수 있어요.`:'결재를 다 하셨어요! 인터폰으로 직원을 부를 수 있어요.',
    meet:()=>(D.meeting||[]).length?'한 명씩 눌러서 물어보세요. 끝나면 왼쪽 위 ‘오피스로’를 누르면 다들 자리로 가요.':'회의할 사람을 골라 주세요.'
  };
  return T[scene]();
}
function buddy(walk){
  const box=$('#buddyBox');
  if(sel){box.innerHTML='';return}
  const sec=S('E02')||{id:'E02',name:'비서'};
  box.innerHTML=`<button class="buddy${walk&&!reduce.matches?' walk':''}" data-act="todo" data-arg="${scene}" aria-label="비서: 할 일 보기">${face(sec,'F2')}<span class="say">${esc(buddyText())}</span></button>`;
}
const KEYS={front:[['유리문','오피스로 들어가기'],['게시판 · 칠판','오늘 소식 · 할 일'],['경리 장부','경리 모니터 창'],['캐비닛','보관함']],
 main:[['직원','모니터 창 (지시 · 대표실 호출)'],['대표실 · 회의실 (뒤쪽 유리방)','결재 · 회의 열기'],['팀 칠판 · 게시판 · 경리 장부','직원 전체 · 오늘 소식 · 비용'],['관리실 문 · 커피바','설정 · 직원 관리 · 커피']],
 boss:[['책상 위 결재함','기안서 결재 (도장)'],['인터폰','직원 불러오기'],['벽 화면','실장 상황판 · 직원 전체']],
 meet:[['직원','한 명씩 대화'],['← 오피스로','회의 끝내기']]};
const keys=()=>{$('#keys').innerHTML=KEYS[scene].map(([a,b])=>`<div><b>${a}</b> → ${b}</div>`).join('')};

function render(walk){
  stage.style.setProperty('--zone',SCENES[scene].zone||'var(--accent)'); stage.dataset.sc=scene;
  const z=ZOOM[scene],Z=SCENES[scene];
  stage.innerHTML=(photo(scene)&&z?`<div class="zoom" style="transform-origin:${z.ox}% ${z.oy}%;transform:scale(${z.k})">${DRAW[scene]()}</div><div class="bg-tag"><b>${Z.code}</b> ${Z.name}</div>`:DRAW[scene]())
   +(scene==='main'&&z?`<div class="camctl"><button data-act="pan" data-arg="-1" aria-label="왼쪽 보기">◀</button><button data-act="camk" aria-label="${cam.k>1?'전체 보기':'크게 보기'}">${cam.k>1?'전체':'크게'}</button><button data-act="pan" data-arg="1" aria-label="오른쪽 보기">▶</button></div>`:'');
  plaque(); buddy(walk); keys();
  if(monFor) monitor(monFor); else $('#mon').hidden=true;
}
function keepRender(){const dl=!$('#dlg').hidden;render();if(dl)dlg()}
function go(k,opt={}){
  if(!SCENES[k]) k='front';
  monFor=null; if(!opt.keepVisitor){visitor=null;sel=null;$('#dlg').hidden=true}
  hide();
  const draw=()=>{scene=k;render(true);if(location.hash.slice(1)!==k)history.replaceState(null,'','#'+k);opt.after&&opt.after()};
  if(reduce.matches||opt.instant){draw();return}
  stage.classList.add('fade'); setTimeout(()=>{draw();stage.classList.remove('fade')},280);
}

/* ───────── 회의 ───────── */
function meetAsk(){
  const pre=new Set(['E01',...trouble().map(s=>s.id)]);
  paper('회의 열기','부를 사람을 고르면 회의실로 걸어 들어와요. (최대 7명)',`<form id="meetForm"><ul class="list">${D.staff.map(s=>`<li>${face(s)}<span class="tt">${dot(s.light)} ${esc(s.name)} · ${esc(s.now)}</span><input type="checkbox" name="m" value="${s.id}" ${pre.has(s.id)?'checked':''} aria-label="${esc(s.name)} 부르기" style="width:22px;height:22px"></li>`).join('')}</ul>
   <div class="btns" style="margin-top:10px"><button class="b main">회의 시작</button></div></form>`);
}
function meetStart(ids){
  hide(); D.meeting=ids.slice(0,7); save();
  go('meet',{after:()=>{
    toast(`${D.meeting.length}명이 회의실로 들어와요`);
    document.querySelectorAll('.stage .fig.stand').forEach((el,i)=>{const id=el.dataset.arg,k=D.meeting.indexOf(id),to=MEET1[k%MEET1.length];el.style.opacity=0;setTimeout(()=>{el.style.opacity=1;glide(el,MEET_DOOR,to)},i*450)});
  }});
}
function meetEnd(){D.meeting=[];sel=null;$('#dlg').hidden=true;save();go('main');toast('회의 끝! 다들 자리로 돌아갔어요')}

/* ───────── 오피스 안 돌아다니기: 가끔 한 명이 일어나 커피·칠판에 다녀옴 ───────── */
let walking=false;
function stroll(){
  if(walking||scene!=='main'||monFor||sel||!$('#pop').hidden||document.hidden||reduce.matches) return;
  const cand=D.staff.filter(s=>s.light==='g'&&where(s).sc==='main'); if(!cand.length) return;
  const s=cand[Math.floor(Math.random()*cand.length)], w=where(s);
  const seatEl=document.querySelector(`.stage .fig[data-arg="${s.id}"]`); if(!seatEl) return;
  const keys=Object.keys(MAIN.spots), t=MAIN.spots[keys[Math.floor(Math.random()*keys.length)]];
  const home={x:w.x,y:w.y+w.dy,h:standH(w.y+w.dy)}, to={x:t.x,y:t.y,h:standH(t.y)};
  const code=`${s.id}-T1`, el=document.createElement('div');
  el.className='fig stand walker'+(IMAGES[code]?' real':''); el.dataset.arg=s.id;
  el.style.cssText=`left:${home.x}%;top:${home.y}%;height:${home.h}%;z-index:70`;
  el.innerHTML=`<span class="shadow"></span><span class="body">${img(code,SIL_STAND)}</span><span class="tag">${dot(s.light)}${esc(s.name)}</span>`;
  const layer=seatEl.parentElement; layer.appendChild(el); seatEl.style.visibility='hidden'; walking=true;
  const done=()=>{el.remove();if(seatEl.isConnected)seatEl.style.visibility='';walking=false};
  glide(el,home,to).then(()=>new Promise(r=>setTimeout(r,1800))).then(()=>el.isConnected?glide(el,to,home):null).then(done,done);
}
setInterval(stroll,6500);

/* ───────── 책상 옆 모니터 창 ───────── */
function openMon(id){monFor=monFor===id?null:id;render()}
function monitor(id){
  const s=S(id),m=$('#mon'),w=s&&where(s);
  if(!s||w.sc!==scene){m.hidden=true;return}
  m.innerHTML=`<div class="scr">
    <div class="hd">${face(s)}${dot(s.light)}${esc(s.name)} 모니터<button class="x2" data-act="monClose" aria-label="닫기">×</button></div>
    <div class="now"><b>지금</b> ${esc(s.now)}</div>
    <div class="n3">${s.nums.map(([a,b])=>`<div><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('')}</div>
    <div class="last">최근 · ${esc(s.last)}</div>
    <div class="mb">${s.tasks.length?`<button data-act="tk">바로 지시 ▾</button>`:''}<button class="call" data-act="call" data-arg="${s.id}">대표실로 호출</button>${s.link?`<a href="${esc(s.link)}" target="_blank" rel="noopener">작업실</a>`:`<button data-act="workroom" data-arg="${s.id}">작업실</button>`}</div>
    <div class="tk" id="tk" hidden>${s.tasks.map((t,i)=>`<button data-act="order" data-arg="${i}">${esc(t)}</button>`).join('')}</div>
    <form id="monForm"><input id="monInput" placeholder="한 줄 지시" aria-label="한 줄 지시"><button>보내기</button></form>
    <div id="monRes"></div></div><div class="stand"></div>`;
  m.hidden=false;peek(m);
  if(!narrow.matches){
    m.style.top=scene==='main'&&w.y<60?'38%':'5%';m.style.bottom='auto';
    if(w.x<55){m.style.left=`${w.x+8}%`;m.style.right='auto'}else{m.style.right=`${100-w.x+8}%`;m.style.left='auto'}
  }
}
const now=()=>{const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')};
function order(text){
  const s=S(monFor||sel); if(!s) return;
  const r=$('#monRes'); if(r) r.innerHTML=`<div class="ok">✔ "${esc(text)}" 지시했어요. 끝나면 대표님 서류함에 기안서로 올라와요.</div>`;
  const tk=$('#tk'); if(tk) tk.hidden=true;
  D.feed.unshift([now(),s.id,'대표님 지시 받음: '+text]); save();
  setTimeout(()=>arriveDoc(s,text),2600);
}
function arriveDoc(s,text){
  const no='AO-1203-'+String(D.nextDoc++).padStart(3,'0');
  D.approve.push({no,date:'12.03 '+now(),who:s.id,title:text,body:'대표님 지시로 만든 결과예요. 확인해 주시면 다음 단계로 넘길게요. (예시 문서)',attach:'결과물 1건',st:{실장:true}});
  D.robot='boss'; save();
  const keepMon=monFor; keepRender(); monFor=keepMon;
  if(scene==='boss'){const r=$('#robot');if(r)glide(r,{x:3,y:84},{x:47,y:84})}
  toast(`서빙 로봇이 ${s.name} 기안서를 대표실 서류함에 놓고 갔어요`);
}

/* ───────── 움직임: 서서 스으윽 ───────── */
function glide(el,from,to,{fadeOut=false}={}){
  return new Promise(res=>{
    if(!el){res();return}
    const hh=from.h&&to.h, sc=y=>0.86+(y-60)/150, s0=hh?from.h/to.h:sc(from.y), s1=hh?1:sc(to.y);
    if(hh) el.style.height=to.h+'%';
    if(reduce.matches){el.style.left=to.x+'%';el.style.top=to.y+'%';if(fadeOut)el.style.opacity=0;res();return}
    const dur=Math.max(900,Math.hypot(to.x-from.x,to.y-from.y)*46);
    const code=el.querySelector('.code'),id=el.dataset.arg;
    if(code&&id)code.textContent=`${id}-${to.x>from.x?'T3 오른쪽 보기':'T2 왼쪽 보기'}`;
    const a=el.animate([{left:from.x+'%',top:from.y+'%',transform:`translate(-50%,-100%) scale(${s0})`,opacity:1},{left:to.x+'%',top:to.y+'%',transform:`translate(-50%,-100%) scale(${s1})`,opacity:fadeOut?0:1}],{duration:dur,easing:'cubic-bezier(.45,.05,.35,1)',fill:'forwards'});
    const body=el.querySelector('.body'),b=body?body.animate([{transform:'translateY(0)'},{transform:'translateY(-1.2%)'},{transform:'translateY(0)'}],{duration:520,iterations:Math.ceil(dur/520)}):null;
    a.onfinish=()=>{b&&b.cancel();if(code&&id)code.textContent=`${id}-T1 정면`;res()};
  });
}

/* ───────── 대표실로 호출 · 대화 상자 ───────── */
function call(id,say){
  const s=S(id); if(!s) return;
  monFor=null; mood='F1';
  if(!D.logs[id]) D.logs[id]=[{r:'a',t:s.hi}];
  if(say) D.logs[id].push({r:'a',t:say});
  if(scene==='boss'&&visitor===id){sel=id;render();dlg();return}
  const enter=()=>{
    visitor=id; sel=id; $('#dlg').hidden=true; render();
    toast(`${jo(s.name,'이','가')} 대표실로 오고 있어요`);
    glide($('#visitor'),doorPt(),visitPt()).then(()=>{if(sel===id)dlg()});
  };
  if(scene==='boss') enter(); else go('boss',{keepVisitor:true,after:enter});
}
const MOOD=[[/고마|잘했|좋아|최고/,'F2'],[/왜|늦|아직|실패/,'F5'],[/급|당장|지금/,'F4'],[/돈|비용|얼마|끊/,'F3']];
function dlg(){
  const s=S(sel),d=$('#dlg'); if(!s){d.hidden=true;return}
  $('#buddyBox').innerHTML='';
  const mine=D.approve.findIndex(a=>a.who===sel);
  d.innerHTML=`<div class="pf">${face(s,mood)}<div><b>${esc(s.name)}</b><br><small>${esc(s.role)}</small><br><small>${dot(s.light)} ${LBL[s.light]}</small></div></div>
   <div class="dbody"><div class="log" id="log">${D.logs[sel].map(m=>`<div class="msg ${m.r}">${esc(m.t)}${m.f?` <span class="fc">[${s.id}-${m.f} ${FACES[m.f]}]</span>`:''}</div>`).join('')}</div>
    <div class="qchips">${s.qa.map(([q])=>`<button data-act="ask" data-arg="${esc(q)}">${esc(q)}</button>`).join('')}${s.tasks.map((t,i)=>`<button data-act="dlgTask" data-arg="${i}">지시: ${esc(t)}</button>`).join('')}</div>
    <form class="dsay" id="dsay"><input id="dsayIn" placeholder="${esc(s.name)}에게 묻거나 지시하기" aria-label="질문이나 지시"><button class="go">보내기</button></form></div>
   <div class="dside">${mine>=0?`<button data-act="approve" data-arg="${mine}">이 직원 결재 서류</button>`:''}${s.link?`<a href="${esc(s.link)}" target="_blank" rel="noopener">작업실 가기</a>`:`<button data-act="workroom" data-arg="${s.id}">작업실 가기</button>`}<button data-act="dlgClose">${visitor===sel?'돌려보내기':'닫기'}</button></div>`;
  d.hidden=false;peek(d);
  const l=$('#log'); l.scrollTop=l.scrollHeight;
}
function ask(q){
  const s=S(sel); if(!s) return;
  D.logs[sel].push({r:'u',t:q});
  const h=s.qa.find(([k])=>k===q);
  mood='F1'; for(const [re,f] of MOOD) if(re.test(q+(h?h[1]:''))){mood=f;break}
  D.logs[sel].push({r:'a',t:h?h[1]:'(시안이라 정해진 질문만 답해요. 완성되면 실제 자료를 보고 답하고, 지시도 실제로 해요.)',f:mood});
  dlg();
}
function dlgClose(){
  const id=sel,s=S(id); $('#dlg').hidden=true;
  const done=()=>{if(visitor===id)visitor=null;sel=null;mood='F1';render()};
  if(scene==='meet'){sel=null;mood='F1';render();return}
  if(visitor===id&&scene==='boss'){glide($('#visitor'),visitPt(),doorPt(),{fadeOut:true}).then(()=>{done();toast(`${jo(s.name,'이','가')} 자리로 돌아갔어요`)})}
  else done();
}

/* ───────── 서류 창 ───────── */
function paper(t,p,body){
  $('#paper').innerHTML=`<div class="ph"><h2>${t}</h2><p>${p}</p><button class="x" data-act="hide" aria-label="닫기">×</button></div>${body}`;
  $('#pop').hidden=false;peek($('#pop')); $('#paper').scrollTop=0;
}
function hide(){$('#pop').hidden=true}

function approve(i){
  if(i!=null) page=+i;
  if(!D.approve.length){paper('대표 결재함','결재 기다리는 서류가 없어요.','<div class="card">오늘 서류는 모두 처리했어요 👏 지난 결재는 프런트 캐비닛(보관함)에 있어요.</div>');return}
  page=Math.max(0,Math.min(page,D.approve.length-1));
  const a=D.approve[page],s=S(a.who)||{name:'(나간 직원)',team:'front'};
  const hasQc=D.staff.some(z=>z.team==='make'&&z.seat===1);
  paper('대표 결재함','도장을 찍어야 실제로 올라가요.',`
   <div class="gian"><h3>기안서</h3>
    <div class="top"><table class="meta"><tr><th>문서번호</th><td>${a.no}</td></tr><tr><th>기안일</th><td>${a.date}</td></tr><tr><th>기안자</th><td>${esc(s.name)} (${TEAMS[s.team]||''})</td></tr></table>
     <table class="sign4"><tr><th>담당</th><th>검수</th><th>실장</th><th>대표</th></tr>
      <tr><td><span class="stamp">${esc(s.name.slice(0,2))}</span></td><td>${hasQc?'<span class="stamp">검수</span>':'<span class="skip">생략</span>'}</td><td>${a.st.실장?'<span class="stamp">실장</span>':'<span class="skip">대기</span>'}</td><td id="ceoCell"></td></tr></table></div>
    <dl><dt>제목</dt><dd>${esc(a.title)}</dd><dt>내용</dt><dd>${esc(a.body)}</dd><dt>첨부</dt><dd>${esc(a.attach)}</dd>
     <dt>대표 의견</dt><dd><textarea id="opinion" placeholder="수정 요청이나 메모를 적어 주세요" aria-label="대표 의견"></textarea></dd></dl>
    <div class="btns" style="justify-content:center;margin-top:12px"><button class="b main" data-act="decide" data-arg="ok">결재 (도장 찍기)</button><button class="b" data-act="decide" data-arg="fix">수정 요청</button><button class="b" data-act="decide" data-arg="no">반려</button></div></div>
   <div class="pager"><button class="b" data-act="approve" data-arg="${page-1}" ${page===0?'disabled':''}>← 앞 서류</button><span>${page+1} / ${D.approve.length} 장</span><button class="b" data-act="approve" data-arg="${page+1}" ${page>=D.approve.length-1?'disabled':''}>다음 서류 →</button></div>`);
}
function decide(k){
  const a=D.approve[page],s=S(a.who),op=($('#opinion').value||'').trim();
  const fin=(msg,res)=>{D.approve.splice(page,1);D.arch.unshift(['12.03',a.who,'결재',`${a.title} · ${res}`]);save();toast(msg);keepRender();approve()};
  if(k==='ok'){
    $('#ceoCell').innerHTML='<span class="stamp new">대표</span>';
    document.querySelectorAll('[data-act="decide"]').forEach(b=>b.disabled=true);
    setTimeout(()=>fin('결재했어요. 완성판에서는 이때 실제로 올라가요','승인'),700);
  }else if(k==='fix') fin(`${s?s.name:'담당'}에게 수정 요청을 보냈어요: ${op||'다시 한번 다듬어 주세요'}`,'수정 요청');
  else fin('반려했어요','반려');
}
function intercom(){
  paper('인터폰','부르면 대표실로 들어와서 자세히 보고해요.',`<ul class="list">${D.staff.filter(s=>s.id!==visitor).map(s=>`<li>${face(s)}<span class="tt">${dot(s.light)} ${esc(s.name)} · ${esc(s.now)}</span><button class="b main" data-act="intercall" data-arg="${s.id}">부르기</button></li>`).join('')}</ul>`);
}
const ZTODO={main:[['긴급석 밈 담당 그림 실패 처리','E06'],['온글 클라우드 확인','E08']],boss:[['밈 기안서 결재','boss'],['상한 변경 기안서 확인','E03']]};
function todoPaper(sc){
  const list=(sc&&ZTODO[sc])||D.todo;
  paper(sc&&ZTODO[sc]?'비서 메모 · '+SCENES[sc].name:'오늘 할 일','비서가 정리했어요. 누르면 그 직원에게 가요.',`<ul class="list">${list.map(([t,id],i)=>`<li><time>${i+1}.</time><span class="tt">${esc(t)}</span><button class="b" data-act="jump" data-arg="${id}">${id==='boss'?'결재함':esc((S(id)||{name:'직원'}).name)+' 보기'}</button></li>`).join('')}</ul>`);
}
function jump(id){
  hide();
  if(id==='boss'){scene==='boss'?approve():go('boss',{after:()=>approve()});return}
  const s=S(id); if(!s) return; const w=where(s);
  if(w.sc!==scene) go(w.sc,{after:()=>openMon(id)}); else openMon(id);
}
function deskCard(s){
  if(!s) return `<div class="card opt"><div class="top"><div class="face">${SIL_FACE}</div><div><h3>${dot('n')} 검수 담당 (빈자리)</h3><div class="role">올리기 전 다른 눈으로 확인 · 머리: 똑똑함</div></div></div><div class="last">(선택 직원 · 아직 빈자리)</div><div class="btns"><button class="b main" data-act="hireQc">채용하기</button></div></div>`;
  return `<div class="card"><div class="top">${face(s)}<div><h3>${dot(s.light)} ${esc(s.name)}</h3><div class="role">${esc(s.role)} · 머리: ${esc(s.brain)}</div></div></div>
   <div class="n3">${s.nums.map(([a,b])=>`<div><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join('')}</div><div class="last">${esc(s.last)}</div>
   <div class="btns"><button class="b main" data-act="jump" data-arg="${s.id}">모니터 보기</button></div></div>`;
}
function team(k){
  if(k==='all'){paper('직원 전체','누르면 그 직원 자리로 가서 모니터를 열어요.',`<div class="grid g3">${D.staff.map(s=>deskCard(s)).join('')}</div>`);return}
  const ppl=D.staff.filter(s=>s.team===k);
  const desc={make:'그림·검수처럼 여러 팀이 같이 쓰는 일을 해요.',site:'사이트 하나씩 맡아서 지켜보고 일해요.'}[k];
  paper(TEAMS[k]+' 칠판',desc,`<div class="grid g3">${ppl.map(s=>deskCard(s)).join('')}${k==='make'&&!ppl.some(s=>s.seat===1)?deskCard(null):''}</div>`);
}
let archCur='전체';
function archive(){
  const cats=['전체','글','그림','보고서','결재'];
  const list=D.arch.filter(a=>archCur==='전체'||a[2]===archCur);
  paper('서류 캐비닛 (보관함)','직원들이 만든 글·그림·보고서와 지난 결재가 날짜별로 쌓여요. 경리가 관리해요.',
   `<div class="filter">${cats.map(c=>`<button class="b" data-act="archCat" data-arg="${c}" aria-pressed="${c===archCur}">${c}</button>`).join('')}</div>
    <ul class="list">${list.map(([d,w,k,t])=>`<li><time>${d}</time><span class="who">${esc((S(w)||{name:'-'}).name)}</span><span class="tt">${esc(t)}</span><span class="who">${k}</span></li>`).join('')||'<li>없어요</li>'}</ul>`);
}
function news(){
  paper('게시판 (오늘 소식)','누가 언제 뭘 했는지 남아요. 줄을 누르면 그 직원 모니터가 열려요.',`<ul class="list">${D.feed.map(([t,w,x])=>`<li class="click" data-act="jump" data-arg="${w}"><time>${t}</time><span class="who">${esc((S(w)||{name:'-'}).name)}</span><span class="tt">${esc(x)}</span></li>`).join('')}</ul>`);
}
function workroom(id){
  const s=S(id);
  paper(esc(s.name)+' 작업실','작업실 주소가 아직 비어 있어요. 관리실에서 주소를 넣으면 여기서 바로 열려요.',`<div class="grid g2"><div class="card"><h3>지금</h3><div>${esc(s.now)}</div><div class="last">최근 · ${esc(s.last)}</div></div><div class="card"><h3>자주 쓰는 지시</h3><ul style="margin:0;padding-left:18px">${s.tasks.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div></div>`);
}
function settings(){
  const auto=D.staff.filter(s=>s.team==='site'||s.id==='E04');
  paper('관리실 (설정)','직원 추가·수정, 하루 상한, 자동 게시를 여기서 바꿔요.',`<div class="grid g2">
   <div class="card"><h3>직원 관리</h3><ul class="list">${D.staff.map(s=>`<li>${face(s)}<span class="tt">${esc(s.name)} · ${TEAMS[s.team]}</span><button class="b" data-act="edit" data-arg="${s.id}">고치기</button></li>`).join('')}</ul>
    <div class="btns"><button class="b main" data-act="edit" data-arg="">+ 직원 추가</button></div></div>
   <div class="card"><h3>돈 · 안전</h3><label class="f" for="capIn">하루 비용 상한 (원)</label><input class="inp" id="capIn" type="number" min="500" step="500" value="${D.cap}">
    <label class="f">자동 게시 (끄면 대표 결재함을 거쳐요)</label>${auto.map(s=>`<div class="sw"><span>${esc(s.name)}</span><input type="checkbox" id="auto-${s.id}" data-act="auto" data-arg="${s.id}" ${D.auto[s.id]?'checked':''} aria-label="${esc(s.name)} 자동 게시"></div>`).join('')}
    <div class="btns" style="margin-top:12px"><button class="b" data-act="resetAsk">시안 처음 상태로</button></div><div id="resetBox"></div></div></div>`);
}
function edit(id,pre){
  const s=id?S(id):Object.assign({name:'',role:'',team:'make',brain:'보통',tasks:[],link:''},pre||{});
  const tone=s.tone||'부드럽고 다정한 가벼운 높임말';
  paper(id?esc(s.name)+' 고치기':'새 직원 들이기',id?'이름·맡은 일·구역을 바꾸면 사무실에 바로 반영돼요.':'구역을 고르면 그 구역의 빈 책상에 앉아요.',`<div class="card"><form id="editForm" data-id="${id||''}">
    <label class="f" for="e-name">이름</label><input class="inp" id="e-name" value="${esc(s.name)}" placeholder="예) 검수 담당" required>
    <label class="f" for="e-role">맡은 일</label><input class="inp" id="e-role" value="${esc(s.role)}" placeholder="예) 올리기 전 다른 눈으로 확인">
    <label class="f" for="e-tone">말투</label><input class="inp" id="e-tone" value="${esc(tone)}">
    <label class="f" for="e-team">구역</label><select class="inp" id="e-team">${Object.entries(TEAMS).map(([k,l])=>`<option value="${k}" ${k===s.team?'selected':''}>${l}</option>`).join('')}</select>
    <label class="f" for="e-brain">머리 (모델)</label><select class="inp" id="e-brain">${['빠름','보통','똑똑함'].map(o=>`<option ${o===s.brain?'selected':''}>${o}</option>`).join('')}</select>
    <label class="f" for="e-tasks">바로 지시 목록 (쉼표로 나눠요)</label><input class="inp" id="e-tasks" value="${esc(s.tasks.join(', '))}">
    <label class="f" for="e-link">작업실 주소</label><input class="inp" id="e-link" value="${esc(s.link||'')}" placeholder="https://…">
    <div class="btns" style="margin-top:12px"><button class="b main">저장</button><button type="button" class="b" data-act="settings">돌아가기</button>${id?`<button type="button" class="b" data-act="fireAsk" data-arg="${id}">내보내기</button>`:''}</div><div id="fireBox"></div></form></div>`);
}
function freeDesk(){for(let i=0;i<MAIN.desks.length;i++) if(!D.staff.some(s=>s.desk===i)) return i; return -1}
function freeSeat(team,name){
  const seats=seatsOf(team);
  for(let i=0;i<seats.length;i++){
    if(D.staff.some(s=>s.team===team&&s.seat===i))continue;
    if(seats[i].reserved&&!name.includes(seats[i].reserved))continue;
    return i;
  }
  return -1;
}
function saveEdit(f){
  const id=f.dataset.id, v=k=>$('#e-'+k).value.trim();
  const name=v('name').slice(0,12); if(!name){$('#e-name').focus();return}
  const team=v('team'), fields={name,role:v('role').slice(0,30)||name,tone:v('tone'),brain:v('brain'),tasks:v('tasks').split(',').map(t=>t.trim()).filter(Boolean),link:v('link')};
  if(fields.link&&!/^https:\/\//.test(fields.link)){toast('작업실 주소는 https:// 로 시작해야 해요');return}
  if(id){
    const s=S(id);
    s.team=team;
    Object.assign(s,fields); toast('저장했어요');
  }else{
    const seat=0, dk=freeDesk(); if(dk<0){toast('오피스에 빈 자리가 없어요 (9자리). 먼저 한 명을 내보내 주세요');return}
    const nid='E'+String(D.nextId++).padStart(2,'0');
    D.staff.push({id:nid,desk:dk,team,seat,light:'g',now:'첫 출근 · 자리 정리 중',nums:[['오늘','0'],['이번 주','0'],['대기','0']],last:'방금 입사',hi:'처음 뵙겠습니다, 대표님!',qa:[['자기소개 해 줘',`${fields.name}이에요. ${fields.role} 맡았어요.`]],...fields});
    toast(`${jo(name,'이','가')} 오피스 빈 책상에 앉았어요 (${nid})`);
  }
  save(); settings(); keepRender();
}
function slots(){
  const groups=[['장면 배경',[...Object.values(SCENES).map(z=>[z.code,z.name+(z.code==='M-01'?' (위에서 본 그림)':' 빈 배경 16:9')]),['R-01','서빙 로봇 (배경 뺀 그림)']]]];
  D.staff.forEach(s=>groups.push([`${s.id} ${s.name}`,[
    ...['일하기','통화','고민','쉬기(소파)'].map((n,i)=>[`${s.id}-S${i+1}`,'앉음 · '+n]),
    ...['정면','왼쪽 보기','오른쪽 보기'].map((n,i)=>[`${s.id}-T${i+1}`,'서기 · '+n]),
    ...Object.entries(FACES).map(([c,n])=>[`${s.id}-${c}`,'얼굴 · '+n])]]));
  const total=groups.reduce((a,g)=>a+g[1].length,0);
  paper(`그림 자리 목록 <small style="font-size:13px;color:var(--muted);font-weight:500">${total}칸 · 채움 ${Object.keys(IMAGES).length}</small>`,'실사 그림이 나오면 이 번호 그대로 끼워요. 점선은 빈 칸이에요.',
   groups.map(([h,l])=>`<div style="margin-bottom:12px"><h3 style="margin:0 0 6px;font-size:15px">${esc(h)}</h3><div class="slot-chips">${l.map(([c,n])=>`<span class="${IMAGES[c]?'filled':''}"><b>${c}</b>${esc(n)}</span>`).join('')}</div></div>`).join(''));
}

let tt; function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2800)}

/* ───────── 누르기 ───────── */
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');
  if(!el){ if(monFor&&e.target.closest('.stage')){monFor=null;render()} return }
  const a=el.dataset.act, arg=el.dataset.arg;
  switch(a){
    case 'go': go(arg); break;
    case 'pan': {cam.x=Math.max(0,Math.min(100,cam.x+(+arg)*50));if(cam.k===1){cam.k=1.3;render();break}const zz=$('.stage .zoom');if(zz){zz.style.transition='transform-origin .6s ease';zz.style.transformOrigin=`${cam.x}% 82%`}break}
    case 'camk': cam.k=cam.k>1?1:1.3; render(); break;
    case 'staff': if((scene==='boss'&&visitor===arg)||scene==='meet'){sel=arg;if(!D.logs[arg])D.logs[arg]=[{r:'a',t:S(arg).hi}];render();dlg();break} openMon(arg); break;
    case 'meetAsk': meetAsk(); break;
    case 'meetEnd': meetEnd(); break;
    case 'mon': openMon(arg); break;
    case 'monClose': monFor=null; render(); break;
    case 'tk': {const t=$('#tk');t.hidden=!t.hidden;break}
    case 'order': order(S(monFor).tasks[+arg]); break;
    case 'call': call(arg, arg==='E01'?null:'부르셨어요, 대표님? 자세히 말씀드릴게요.'); break;
    case 'workroom': workroom(arg); break;
    case 'news': news(); break;
    case 'todo': todoPaper(arg); break;
    case 'archive': archive(); break;
    case 'archCat': archCur=arg; archive(); break;
    case 'approve': approve(arg); break;
    case 'decide': decide(arg); break;
    case 'intercom': intercom(); break;
    case 'intercall': hide(); call(arg,'부르셨어요, 대표님?'); break;
    case 'team': team(arg); break;
    case 'hireQc': edit('',{name:'검수 담당',role:'올리기 전 다른 눈으로 확인',team:'make',brain:'똑똑함'}); break;
    case 'jump': jump(arg); break;
    case 'settings': settings(); break;
    case 'edit': edit(arg); break;
    case 'fireAsk': $('#fireBox').innerHTML=`<div class="card" style="margin-top:8px">정말 내보낼까요? 책상과 그림 자리도 같이 사라져요.<div class="btns"><button type="button" class="b main" data-act="fire" data-arg="${arg}">네, 내보내기</button><button type="button" class="b" data-act="settings">그만두기</button></div></div>`; break;
    case 'fire': D.staff=D.staff.filter(s=>s.id!==arg); save(); settings(); keepRender(); toast('내보냈어요'); break;
    case 'auto': D.auto[arg]=el.checked; save(); break;
    case 'resetAsk': $('#resetBox').innerHTML=`<div class="card" style="margin-top:8px">직원·결재·비용 예시를 처음 상태로 돌릴까요?<div class="btns"><button class="b main" data-act="reset">돌리기</button></div></div>`; break;
    case 'reset': D=defaults(); save(); visitor=null; sel=null; $('#dlg').hidden=true; applyDev(); go('front',{instant:true}); toast('처음 상태로 돌렸어요'); break;
    case 'coffee': toast('커피 한 잔 ☕ 쉬는 직원들이 여기 모여요'); break;
    case 'hide': hide(); break;
    case 'ask': ask(arg); break;
    case 'dlgTask': {const s=S(sel),t=s.tasks[+arg];D.logs[sel].push({r:'u',t:t+' 해 줘'},{r:'a',t:`네! "${t}" 시작할게요. 끝나면 결재함에 기안서로 올릴게요.`,f:'F2'});mood='F2';dlg();setTimeout(()=>arriveDoc(s,t),2600);break}
    case 'dlgClose': dlgClose(); break;
  }
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const f=e.target;
  if(f.id==='monForm'){const v=$('#monInput').value.trim();if(v){$('#monInput').value='';order(v)}}
  if(f.id==='dsay'){const v=$('#dsayIn').value.trim();if(v)ask(v)}
  if(f.id==='editForm') saveEdit(f);
  if(f.id==='meetForm'){const ids=[...f.querySelectorAll('input[name=m]:checked')].map(i=>i.value);if(!ids.length){toast('한 명 이상 골라 주세요');return}meetStart(ids)}
});
document.addEventListener('change',e=>{if(e.target.id==='capIn'){D.cap=Math.max(500,+e.target.value||3000);save();toast(`상한을 ${won(D.cap)}으로 바꿨어요 (시안)`);keepRender()}});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){ if(!$('#pop').hidden) hide(); else if(monFor){monFor=null;render()} else if(sel) dlgClose() }
  if((e.key==='Enter'||e.key===' ')&&e.target.classList&&e.target.classList.contains('room')){e.preventDefault();go(e.target.dataset.arg)}
});
$('#pop').addEventListener('click',e=>{if(e.target.id==='pop')hide()});
/* 오피스에서 끌어서 좌우로 둘러보기 */
let drag=null,dragged=false;
stage.addEventListener('pointerdown',e=>{if(scene!=='main'||cam.k===1||e.target.closest('.camctl'))return;drag={x:e.clientX,c:cam.x};dragged=false});
addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>8)dragged=true;if(!dragged)return;
  cam.x=Math.max(0,Math.min(100,drag.c-dx/stage.clientWidth*100/(1-1/cam.k)));const zz=$('.stage .zoom');if(zz){zz.style.transition='none';zz.style.transformOrigin=`${cam.x}% 82%`}});
const endDrag=()=>{drag=null;setTimeout(()=>dragged=false,0)};
['pointerup','pointercancel','mouseup'].forEach(t=>addEventListener(t,endDrag));
stage.addEventListener('dragstart',e=>e.preventDefault());
stage.addEventListener('click',e=>{if(dragged){e.stopPropagation();e.preventDefault()}},true);
$('#slotsBtn').onclick=slots;
$('#codesBtn').onclick=()=>{D.codes=!D.codes;save();applyDev()};
$('#look').onchange=e=>{D.look=e.target.value;save();if(scene!=='map')keepRender();toast(`풍경 후보: ${LOOKS[D.look]} (그림이 오면 이 배경으로 바뀌어요)`)};
function applyDev(){$('#look').value=D.look;document.body.classList.toggle('hide-codes',!D.codes);$('#codesBtn').setAttribute('aria-pressed',D.codes)}
window.addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(h&&h!==scene&&SCENES[h])go(h)});
applyDev();
go(SCENES[location.hash.slice(1)]?location.hash.slice(1):'front',{instant:true});
