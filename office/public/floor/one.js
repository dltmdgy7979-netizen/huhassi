{
const R=1376/768; // 장면 가로:세로
const C={g:'#3BA55C',y:'#E2B33C',r:'#D9534F',n:'#9AA0A6'};
// 자리: x 가운데(%), T 책상 윗면(%) 또는 foot 발끝(%), h 사람 전체 높이(장면 높이 %), lap 노트북 가림 [x0,y0,x1,y1]
const SEAT={
  b1:{x:26.11, T:48.05, h:16, lap:[24.51, 47.07, 26.65, 49.09]},
  b2:{x:38.83, T:48.05, h:16, lap:[37.23, 47.07, 39.37, 49.09]},
  b3:{x:51.54, T:48.05, h:16, lap:[49.95, 47.07, 52.09, 49.09]},
  b4:{x:64.26, T:48.05, h:16, lap:[62.66, 47.07, 64.81, 49.09]},
  b5:{x:76.98, T:48.05, h:16, lap:[75.38, 47.07, 77.53, 49.09]},
  f1:{x:32.59, T:67.7, h:19.5, lap:[30.61, 66.48, 33.26, 68.95]},
  f2:{x:45.31, T:67.7, h:19.5, lap:[43.33, 66.48, 45.98, 68.95]},
  f3:{x:58.02, T:67.7, h:19.5, lap:[56.05, 66.48, 58.7, 68.95]},
  f4:{x:70.74, T:67.7, h:19.5, lap:[68.76, 66.48, 71.42, 68.95]},
  so1:{x:6, foot:97.5, h:25},
  so2:{x:13.4, foot:97.5, h:25}
};
const STAFF=[
 ['E01','실장','g','Sa','f1','오늘 할 일 7개 중 4개 끝났어요.'],
 ['E02','비서','g','S','f2','대표님 결재 3건 올려 뒀어요.'],
 ['E09','검수원','g','Sa','f3','새 그림 2장 검수 끝났어요.'],
 ['E03','경리','g','Sa','b1','오늘 그림비 1,020원 썼어요.'],
 ['E04','디자이너','y','Sb','b2','배경 책상 배치 고민 중이에요.'],
 ['E08','SNS 담당','y','Sb','b4','온글 소식이 6시간째 없어요.'],
 ['E06','밈 담당','r','Sb','b5','밈 사이트 글이 안 올라가요!'],
 ['E07','북 담당','n','Sb','so1','오늘 원고가 없어서 라운지에서 쉬는 중이에요.'],
 ['E05','여행 담당','g','Sb','so2','소파에서 주말 축제 후보 보는 중이에요.']
];
const z=document.getElementById('zoomer'),stage=document.getElementById('stage'),bubble=document.getElementById('bubble');
const W=h=>h*(480/720)/R; // 사람 폭(장면 폭 %)
function cut([x0,y0,x1,y1],zi){
  const d=document.createElement('div');d.className='cut';
  Object.assign(d.style,{left:x0+'%',top:y0+'%',width:(x1-x0)+'%',height:(y1-y0)+'%',zIndex:zi,
    backgroundSize:`${100*100/(x1-x0)}% ${100*100/(y1-y0)}%`,backgroundPosition:`${x0/(100-(x1-x0))*100}% ${y0/(100-(y1-y0))*100}%`});
  z.appendChild(d);
}
STAFF.forEach(([id,name,s,pose,seat,say])=>{
  const t=SEAT[seat],w=W(t.h),el=document.createElement('div');el.className='p';
  let top,vis;
  if(t.T!=null){top=t.T-0.45*t.h;vis=0.45*t.h}else{top=t.foot-t.h;vis=t.h}
  const zz=(t.T!=null?(t.T>60?14:10):(t.foot>80?18:8));Object.assign(el.style,{left:(t.x-w/2)+'%',top:top+'%',width:w+'%',height:vis+'%',zIndex:zz});
  el.innerHTML=`<div class="body" style="height:100%"><img src="img/staff/${id}-${pose}.webp" alt="${name}"></div>`;
  const tg=document.createElement('div');tg.className='p tagwrap';Object.assign(tg.style,{left:t.x+'%',top:top+'%',width:0,height:0,zIndex:30});
  tg.innerHTML=`<div class="tag"><i style="background:${C[s]}"></i>${name}</div>`;tg.onclick=e=>el.onclick(e);
  el.onclick=e=>{e.stopPropagation();focus(t.x,top+vis/2,2.4);bubble.textContent=`${name}: ${say}`;bubble.hidden=false};
  z.appendChild(el);z.appendChild(tg);
  if(t.foot!=null){const sh=document.createElement('div');sh.className='shade';Object.assign(sh.style,{left:(t.x-w*0.6)+'%',top:(t.foot-t.h*0.05)+'%',width:w*1.2+'%',height:t.h*0.1+'%',zIndex:9});z.appendChild(sh)}
  if(t.lap)cut(t.lap,zz+1);
});
// 라운지로 간 두 사람의 빈 책상
[[51.54,42.05,'북 담당 자리 비움 · 라운지'],[70.74,60.7,'여행 담당 자리 비움 · 라운지']].forEach(([x,y,txt])=>{const d=document.createElement('div');d.className='free';d.style.left=x+'%';d.style.top=y+'%';d.style.zIndex=12;d.textContent=txt;z.appendChild(d)});
// 대표실·회의실 누르는 곳
const ROOMS={boss:['img/BOSS1P_2.webp','대표실 · 부른 직원이 책상 앞에 와서 서요',[25.8,15.6,14.5,22.5]],meet:['img/MEET_BIG_2.webp','회의실 12석 · 부른 직원들이 테이블에 둘러서요',[41.8,15.6,17.4,22.5]]};
Object.entries(ROOMS).forEach(([k,[,,[x,y,w,h]]])=>{const d=document.createElement('div');d.className='hot';Object.assign(d.style,{left:x+'%',top:y+'%',width:w+'%',height:h+'%',zIndex:8});d.title=k==='boss'?'대표실 들어가기':'회의실 들어가기';d.onclick=e=>{e.stopPropagation();openRoom(k)};z.appendChild(d)});
const room=document.getElementById('room');
function openRoom(k){const [f,c]=ROOMS[k];const im=document.getElementById('roomImg');im.src=f;im.alt=c;document.getElementById('roomCap').textContent=c;room.hidden=false;bubble.hidden=true}
document.getElementById('roomBack').onclick=e=>{e.stopPropagation();room.hidden=true};
// 확대·이동 상태
const S={k:1,tx:0,ty:0},KMAX=4;
function clampS(){const st=stage.getBoundingClientRect();S.k=Math.min(KMAX,Math.max(1,S.k));
  S.tx=Math.min(0,Math.max(st.width*(1-S.k),S.tx));S.ty=Math.min(0,Math.max(st.height*(1-S.k),S.ty))}
function apply(anim){clampS();z.classList.toggle('anim',!!anim);z.style.transform=S.k===1?'':`translate(${S.tx}px,${S.ty}px) scale(${S.k})`}
function focus(cx,cy,k){const st=stage.getBoundingClientRect();S.k=k;S.tx=st.width/2-k*cx/100*st.width;S.ty=st.height/2-k*cy/100*st.height;apply(true)}
function zoomAt(f,px,py,anim){const wx=(px-S.tx)/S.k,wy=(py-S.ty)/S.k;S.k=Math.min(KMAX,Math.max(1,S.k*f));S.tx=px-wx*S.k;S.ty=py-wy*S.k;apply(anim)}
// 손가락·마우스
const P=new Map();let g=null,moved=false;
function rel(e){const r=stage.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
function startG(){const pts=[...P.values()];moved=moved||false;
  if(pts.length>=2){const[a,b]=pts;g={pinch:1,d:Math.hypot(a.x-b.x,a.y-b.y),mx:(a.x+b.x)/2,my:(a.y+b.y)/2,k:S.k,tx:S.tx,ty:S.ty}}
  else if(pts.length===1){g={x:pts[0].x,y:pts[0].y,tx:S.tx,ty:S.ty}}else g=null}
stage.addEventListener('pointerdown',e=>{if(!room.hidden||e.target.closest('.zbtn'))return;P.set(e.pointerId,rel(e));moved=false;startG()});
stage.addEventListener('pointermove',e=>{if(!P.has(e.pointerId)||!g)return;P.set(e.pointerId,rel(e));const pts=[...P.values()];
  if(g.pinch&&pts.length>=2){const[a,b]=pts,d=Math.hypot(a.x-b.x,a.y-b.y),mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    const k=Math.min(KMAX,Math.max(1,g.k*d/g.d)),wx=(g.mx-g.tx)/g.k,wy=(g.my-g.ty)/g.k;S.k=k;S.tx=mx-wx*k;S.ty=my-wy*k;moved=true;apply(false);mark(-1)}
  else if(!g.pinch){const dx=pts[0].x-g.x,dy=pts[0].y-g.y;if(Math.abs(dx)+Math.abs(dy)>6)moved=true;
    if(moved&&S.k>1){stage.classList.add('drag');S.tx=g.tx+dx;S.ty=g.ty+dy;apply(false)}}});
function endP(e){if(!P.has(e.pointerId))return;P.delete(e.pointerId);stage.classList.remove('drag');startG()}
['pointerup','pointercancel','pointerleave'].forEach(t=>stage.addEventListener(t,endP));
stage.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false}},true);
stage.addEventListener('wheel',e=>{if(!room.hidden)return;e.preventDefault();const p=rel(e);zoomAt(e.deltaY<0?1.2:1/1.2,p.x,p.y,false);mark(S.k===1?0:-1)},{passive:false});
const zc=f=>{const r=stage.getBoundingClientRect();zoomAt(f,r.width/2,r.height/2,true);mark(S.k===1?0:-1)};
document.getElementById('zin').onclick=e=>{e.stopPropagation();zc(1.5)};
document.getElementById('zout').onclick=e=>{e.stopPropagation();zc(1/1.5)};
stage.addEventListener('click',()=>{if(!room.hidden)return;bubble.hidden=true});
const VIEWS=[['전체',null],['업무 책상',[52,58,1.8]],['탕비실',[74,28,2.3]],['라운지',[12,80,2.2]],['대표실 들어가기','boss'],['회의실 들어가기','meet']];
const zb=document.getElementById('zones');
VIEWS.forEach(([n,v],i)=>{const b=document.createElement('button');b.textContent=n;if(typeof v==='string')b.className='room-btn';
  b.onclick=e=>{e.stopPropagation();bubble.hidden=true;if(typeof v==='string'){openRoom(v);return}room.hidden=true;v?focus(...v):focus(0,0,1);mark(i)};zb.appendChild(b)});
function mark(i){[...zb.children].forEach((b,j)=>b.classList.toggle('on',j===i))}
mark(0);
addEventListener('resize',()=>{S.k=1;S.tx=S.ty=0;apply(false);mark(0)});
}
