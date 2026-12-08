/** A global knowledge leaderboard, independent of coins, XP and client movement scores. */
const PlatformRanking=(()=>{
 let data=null,error='',loading=false,owner=null,at=0,epoch=0;
 const identity=()=>authState().mode==='account'?authState().user?.id:null;
 function practiceNotice(){return 'نقاط هذه الجولة تبقى في اللعبة؛ الترتيب العام يعتمد على الجولات التي يسجلها الخادم.';}
 function invalidate(){at=0;}
 function markup(compact=false){
  if(!identity())return '<p>سجّل الدخول لعرض ترتيب المعرفة العام.</p>';
  if(owner!==identity())return '<p role="status">جارٍ تحميل ترتيب اللاعبين…</p>';
  if(loading)return '<p role="status">جارٍ تحميل ترتيب اللاعبين…</p>';
  if(error)return '<p role="status">'+e(error)+'</p><button class="btn btn-outline" data-platform-ranking>إعادة المحاولة</button>';
  if(!data)return '<button class="btn btn-outline" data-platform-ranking>عرض المتصدرين</button>';
  const m=data.me||{},rows=(data.top||[]).slice(0,compact?3:50);
  return '<div class="platform-rank-metrics"><span>مجموع نقاطي <strong>'+nf(m.points)+'</strong></span><span>الألعاب <strong>'+nf(m.games)+'</strong></span><span>التحديات <strong>'+nf(m.challenges)+'</strong></span><span>ترتيبي <strong>'+(m.rank?nf(m.rank):'—')+'</strong></span></div>'+
   (rows.length?'<div class="wall-table"><table><thead><tr><th>المركز</th><th>اللاعب</th><th>الألعاب</th><th>التحديات</th><th>المجموع</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+nf(r.rank)+'</td><td>'+e(r.name)+'</td><td>'+nf(r.games)+'</td><td>'+nf(r.challenges)+'</td><td>'+nf(r.points)+'</td></tr>').join('')+'</tbody></table></div>':'<p>لا توجد نتائج مؤكدة بعد.</p>')+
   '<button class="btn btn-outline" data-platform-ranking>تحديث الترتيب</button>';
 }
 function panel(compact=false){return '<section class="surface panel platform-ranking"><h2>🏆 '+(compact?'متصدرو الموقع':'الترتيب العام للموقع')+'</h2><p>10 نقاط لكل سؤال صحيح مختلف في كل فئة من الجولات المؤكدة بسجلات الخادم. تتوفر جولات مصنفة في الألعاب الحركية الثلاث عند تسجيل الدخول؛ التدريب المحلي والمواجهات الحركية المباشرة غير مصنفة. نقاط الحركة والعملات منفصلة؛ لا تتكرر نقاط السؤال في الفئة نفسها.</p><div data-platform-board data-compact="'+(compact?'1':'0')+'">'+markup(compact)+'</div>'+(compact?'<button class="btn btn-primary" data-action="navigate" data-page="ranking">عرض الترتيب الكامل</button>':'')+'</section>';}
 function paint(){for(const el of document.querySelectorAll('[data-platform-board]'))el.innerHTML=markup(el.dataset.compact==='1');}
 async function load(force=false){
  const user=identity();if(owner!==user){owner=user;data=null;error='';at=0;loading=false;epoch++;}
  if(!user||loading||!force&&at&&Date.now()-at<15000){paint();return;}
  const request=++epoch;loading=true;error='';paint();
  try{const result=await Auth.platformRpc('platform_leaderboard');if(request===epoch&&user===identity())data=result;}
  catch(err){if(request===epoch)error=err.message;}
  finally{if(request===epoch){loading=false;at=Date.now();paint();}}
 }
 function bind(){if(document.querySelector('[data-platform-board]'))void load();}
 document.addEventListener('click',ev=>{if(ev.target.closest('[data-platform-ranking]'))void load(true);});
 return {practiceNotice,invalidate,panel,bind};
})();