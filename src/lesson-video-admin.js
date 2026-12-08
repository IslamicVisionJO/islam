/** Teacher uploads live beside the track selector. Built-in lesson videos remain unchanged. */
const LessonVideoAdmin=(()=>{
 let rows=[],owner=null,loaded=false,loading=false,error='',editId=null,saving=false,epoch=0;
 const admin=()=>authState().isAdmin===true;
 const identity=()=>authState().user?.id||null;
 const label=id=>byLesson(id)?.name||id;
 function options(selected=''){
  return '<option value="">اختر الدرس</option>'+S.units.map(u=>'<optgroup label="'+e((u.id.startsWith('s1_')?'السنة/الفصل الأول':'السنة/الفصل الثاني')+' · '+u.name)+'">'+u.lessons.map(l=>'<option value="'+e(l.id)+'" '+(l.id===selected?'selected':'')+'>'+e(l.name)+'</option>').join('')+'</optgroup>').join('');
 }
 function editor(){
  const row=rows.find(x=>x.id===editId)||{};
  return '<form id="lesson-video-editor"><h3>'+(row.id?'تعديل فيديو':'إضافة فيديو جديد')+'</h3><label>الدرس<select name="lesson" required>'+options(row.lesson_id)+'</select></label><label>عنوان الفيديو<input name="title" maxlength="120" required value="'+e(row.title||'')+'"></label><label>'+(row.id?'استبدال الفيديو (اختياري)':'ملف الفيديو')+'<input type="file" name="video" accept="video/mp4,video/webm" '+(row.id?'':'required')+'></label><p class="muted">MP4 أو WebM، حتى 20 ميغابايت. يظهر الفيديو في الدرس نفسه في المسارين.</p><label><input type="checkbox" name="published" '+(row.id?(row.published?'checked':''):'checked')+'> نشر للطلاب</label><progress max="100" value="0" hidden></progress><p role="status" data-video-status></p><button class="btn btn-primary" type="submit">حفظ الفيديو</button>'+(row.id?'<button type="button" class="btn" data-lesson-video="cancel">إلغاء</button>':'')+'</form>';
 }
 function markup(){
  if(loading&&!loaded)return '<p role="status">جارٍ تحميل الفيديوهات…</p>';
  if(error)return '<p role="status">'+e(error)+'</p><button class="btn btn-outline" data-lesson-video="refresh">إعادة المحاولة</button>';
  return editor()+'<h3>الفيديوهات المضافة</h3>'+(rows.length?rows.map(r=>'<article class="surface panel"><strong>'+e(r.title)+'</strong><p>'+e(label(r.lesson_id))+' · '+(r.published?'منشور':'مسودة')+'</p><button type="button" class="btn" data-lesson-video="edit" data-id="'+e(r.id)+'">تعديل</button> <button type="button" class="btn btn-outline" data-lesson-video="delete" data-id="'+e(r.id)+'">حذف</button></article>').join(''):'<p>لا توجد فيديوهات مضافة بعد.</p>');
 }
 function adminPanel(){return admin()?'<section class="surface panel lesson-video-manager"><h2>إدارة فيديوهات شرح الدروس</h2><p>أضف فيديو لأي درس قبل اختيار المسار الدراسي.</p><div id="lesson-video-manager">'+markup()+'</div></section>':'';}
 function videoMarkup(id){
  return rows.filter(r=>r.lesson_id===id&&r.published).map(r=>'<article class="surface panel"><h3>'+e(r.title)+'</h3><video controls playsinline preload="none" hidden aria-label="'+e(r.title)+'"></video><button class="btn btn-outline" data-lesson-video="play" data-id="'+e(r.id)+'">تشغيل الفيديو</button><p role="status"></p></article>').join('')||(!loaded&&!error?'<p>جارٍ تحميل الفيديوهات الإضافية…</p>':error?'<p>تعذر تحميل الفيديوهات الإضافية. الفيديو الأصلي متاح إن وجد.</p>':'<p>لا توجد فيديوهات إضافية لهذا الدرس.</p>');
 }
 function lessonPanel(id){return '<section class="lesson-extra-videos"><h2>فيديوهات إضافية للدرس</h2><div data-lesson-videos="'+e(id)+'">'+videoMarkup(id)+'</div></section>';}
 function paint(){
  const el=document.getElementById('lesson-video-manager');if(el&&!saving)el.innerHTML=markup();
  for(const el of document.querySelectorAll('[data-lesson-videos]'))if(!el.querySelector('video[src]'))el.innerHTML=videoMarkup(el.dataset.lessonVideos);
 }
 async function load(force=false){
  const user=identity(),key=user+'/'+admin();if(owner!==key){owner=key;rows=[];loaded=false;loading=false;error='';editId=null;epoch++;}
  if(loading||!force&&loaded){paint();return;}
  const request=++epoch;loading=true;error='';paint();
  try{const result=await Auth.platformRpc('lesson_video_list',{p_manage:admin()});if(request===epoch){rows=Array.isArray(result)?result:[];loaded=true;}}
  catch(err){if(request===epoch)error=err.message;}
  finally{if(request===epoch){loading=false;paint();}}
 }
 function bind(){if(document.getElementById('lesson-video-manager')||document.querySelector('[data-lesson-videos]')){if(!loaded||owner!==identity()+'/'+admin())void load();}}
 document.addEventListener('submit',async ev=>{
  if(ev.target.id!=='lesson-video-editor')return;ev.preventDefault();if(!admin()||saving)return;
  const form=ev.target,fields=new FormData(form),row=rows.find(x=>x.id===editId),file=form.elements.video.files[0],progress=form.querySelector('progress'),status=form.querySelector('[data-video-status]'),scope=storageScope();
  if(!byLesson(fields.get('lesson')))return;let uploaded=null,saved=false;
  saving=true;const controls=[...form.elements];controls.forEach(el=>el.disabled=true);
  try{
   if(file){progress.hidden=false;status.textContent='رفع الفيديو…';uploaded=await Auth.steamUploadVideo(file,p=>{progress.value=p;status.textContent='رفع الفيديو '+nf(p)+'٪';},'lesson-videos');}
   if(scope!==storageScope()||!admin())throw Error('تغير الحساب أثناء الرفع.');
   const path=uploaded||row?.path;if(!path)throw Error('اختر ملف فيديو.');
   await Auth.platformRpc('lesson_video_save',{p_id:row?.id||null,p_lesson:fields.get('lesson'),p_title:fields.get('title'),p_path:path,p_published:fields.has('published')});saved=true;
   if(uploaded&&row?.path&&row.path!==uploaded)try{await Auth.steamRemoveVideos([row.path],'lesson-videos');}catch(err){notify(err.message);}
   editId=null;saving=false;await load(true);notify('تم حفظ الفيديو.');
  }catch(err){if(uploaded&&!saved&&scope===storageScope()&&admin())try{await Auth.steamRemoveVideos([uploaded],'lesson-videos');}catch{}status.textContent=err.message;notify(err.message);}
  finally{saving=false;controls.forEach(el=>el.disabled=false);}
 });
 document.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-lesson-video]');if(!b||saving)return;const action=b.dataset.lessonVideo,row=rows.find(x=>x.id===b.dataset.id);
  if(action==='play'&&row?.published){b.disabled=true;const v=b.parentElement.querySelector('video');try{v.src=await Auth.steamVideoUrl(row.path,'lesson-videos');v.hidden=false;b.hidden=true;await v.play().catch(()=>{});}catch(err){b.disabled=false;b.parentElement.querySelector('[role=status]').textContent=err.message;}return;}
  if(!admin())return;
  if(action==='refresh'){await load(true);return;}
  if(action==='edit'&&row){editId=row.id;paint();document.getElementById('lesson-video-editor')?.scrollIntoView({block:'start'});return;}
  if(action==='cancel'){editId=null;paint();return;}
  if(action==='delete'&&row&&confirm('حذف الفيديو من شرح الدرس؟')){saving=true;b.disabled=true;try{const path=await Auth.platformRpc('lesson_video_delete',{p_id:row.id});if(path)try{await Auth.steamRemoveVideos([path],'lesson-videos');}catch(err){notify(err.message);}editId=null;saving=false;await load(true);}catch(err){notify(err.message);}finally{saving=false;b.disabled=false;}}
 });
 return {adminPanel,lessonPanel,bind};
})();