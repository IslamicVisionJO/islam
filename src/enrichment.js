const Enrichment=(()=>{
 const fields=[
  ['العلوم · Science','من دون إهدار ماء، احسب حجم الماء الذي يجمعه وعاء تحت صنبور يتسرّب خلال دقيقة. قدّر الحجم خلال يوم، وأبلغ مسؤول الصيانة، ثم أعد القياس بعد الإصلاح. اربط النتيجة بترشيد الاستهلاك في درس الأمن الغذائي، الفصل الأول ص 143.'],
  ['التكنولوجيا · Technology','صمّم بطاقة رقمية للتحقق من الأخبار تراعي خصوصية أصحابها وتوضح مصادرها.'],
  ['الهندسة · Engineering','ارسم نموذجًا لتجميع مياه المطر وقارن بين الحلول بحسب الكلفة والمنفعة.'],
  ['الفنون · Arts','صمّم ملصقًا يعبّر عن قيمة الرفق باستخدام الخط العربي والتكوين البصري.'],
  ['الرياضيات · Mathematics','احسب أثر تنظيم ميزانية مبادرة تطوعية ومثّل أوجه الإنفاق بمخطط بياني.']
 ];
 const topics=[
  ['الأخلاق الإسلامية','حسن الخلق يظهر في طريقة الرد عند الاختلاف.','اعترض زميل على رأيك أمام الصف.','استمع إليه ثم ناقش الفكرة بهدوء من دون تجريح.','لقمان 18–19'],
  ['بر الوالدين','الإحسان يشمل الكلام الطيب والمساعدة بحسب الحاجة.','عاد أحد والديك متعبًا من العمل.','اعرض تولّي مهمة منزلية وتحدث باحترام إذا اختلفتما.','الإسراء 23–24'],
  ['الصدق والأمانة','الأمانة تحفظ حقوق الناس وتقوم على الصدق.','وجدت مبلغًا في الساحة المدرسية.','سلّمه للإدارة واشرح أين وجدته.','النساء 58'],
  ['احترام الآخرين','كرامة الإنسان تقتضي احترامه ولو اختلفت معه.','أخطأ طالب في قراءة نص أمام الجميع.','أعطه وقتًا للمحاولة وقدّم التصحيح بلطف.','الحجرات 11'],
  ['التعامل مع الأصدقاء','الصداقة تقوى بالنصح والوفاء والستر.','طلب صديق مشاركة صورة أحرجت زميلًا.','امتنع عن نشرها واشرح الضرر لصديقك.','الحجرات 12'],
  ['المسؤولية المجتمعية','المبادرة النافعة تبدأ بملاحظة حاجة يمكن معالجتها.','هناك طلاب يصعب عليهم الوصول إلى مواد المراجعة.','نسّق مع المعلم لتنظيم مشاركة المواد بين الطلاب.','المائدة 2'],
  ['المحافظة على البيئة','ترشيد الموارد يحفظها ويحدّ من الضرر على الآخرين.','يُترك صنبور الماء مفتوحًا بعد النشاط.','أغلقه وبلّغ عن التسرب وتابع إصلاحه.','الأعراف 31'],
  ['وسائل التواصل الاجتماعي','المسؤولية تشمل التثبت واحترام الخصوصية.','وصلتك رسالة تدّعي إلغاء الدوام بلا مصدر.','تحقق من إعلان المدرسة قبل إعادة الإرسال.','الحجرات 6'],
  ['الاستخدام المسؤول للتكنولوجيا','الخصوصية والصدق مطلوبان عند استخدام الأدوات الرقمية.','تريد استخدام أداة رقمية للمساعدة في واجب.','تأكد من الناتج واذكر المساعدة إذا طلب المعلم، واحذف الأسماء من أي ملف ترفعه.','الإسراء 36'],
  ['مواجهة التنمر والشائعات','رد الأذى يشمل عدم المشاركة ومساعدة المتضرر.','ينشر طلاب تعليقًا ساخرًا في مجموعة الصف.','امتنع عن التفاعل معه وادعم المتضرر وأبلغ شخصًا موثوقًا.','الحجرات 11–12'],
  ['إدارة الوقت','الالتزام بالواجبات يتحقق بتحديد الأولويات.','تتراكم المهام قبل أسبوع الامتحان.','قسّمها إلى فترات واضحة وخصص وقتًا للراحة والعبادة.','العصر 1–3'],
  ['العمل والتطوع','العمل النافع يحتاج اتفاقًا واضحًا وإتقانًا للمهمة.','شاركت في تنظيم حملة تنظيف.','حدّد دورك وموعد تسليمه ونسّق مع الفريق.','المائدة 2'],
  ['الوسطية والاعتدال','التوازن يساعد على أداء الواجبات دون إسراف أو إهمال.','تراجع لفترة طويلة وتفقد التركيز.','ضع جدولًا يوزع الدراسة والنوم والنشاط البدني.','البقرة 143'],
  ['حقوق الإنسان','العدل والكرامة أساس في التعامل مع الجميع.','توزع المجموعة الأدوار على أعضائها حسب صداقاتهم.','اتفقوا على معيار عادل وامنحوا الجميع فرصة المشاركة.','الإسراء 70، المائدة 8'],
  ['التعاون والتكافل الاجتماعي','المساعدة تراعي حاجة المستفيد وتحفظ كرامته.','يحتاج بعض الزملاء إلى أدوات مدرسية.','نظّم جمع الأدوات مع المعلم واحفظ أسماء المستفيدين.','المائدة 2'],
  ['القيم في المدرسة والأسرة والمجتمع','يمكن تطبيق القيمة نفسها في مواقف مختلفة.','اتفقت مع أخيك وفريق الصف على تقسيم المسؤوليات.','اكتب ما تعهدت به، ونفّذه أو اعتذر مبكرًا إن تعذّر.','المائدة 1'],
  ['ميزانية وجبة صفّية','يُعين تقدير الحاجة قبل الشراء على حفظ الطعام والمال.','طُلب منك تجهيز وجبة لاثني عشر طالبًا، وبقي طعام في النشاط السابق.','سجّل عدد المشاركين والحصص المطلوبة، ثم قارن بعد النشاط بين ما قُدّم وما استُهلك وعدّل التقدير للمرة المقبلة.','الأعراف 31','s1_u04_l06','الأمن الغذائي، الفصل الأول ص 143'],
  ['توزيع أدوار مشروع مشترك','يراعي الفريق طاقة كل فرد عند توزيع التكليف.','يتزامن موعد العرض المدرسي مع ظرف صحي لأحد أفراد الفريق.','اسأله عن الجزء الذي يستطيع إنجازه، ثم اتفقوا معه على بديل وموعد معقول، وراجعوا التنفيذ معًا.','البقرة 286','u01_l01','خواتيم سورة البقرة، الفصل الثاني ص 7']
 ];
 let rows=[], manage=false, edit=null, loading=false, message='', generation=0;
 let mediaReady=false,draft=null,coverKey=null,mediaCounter=0,savingMedia=false;
 const admin=()=>authState().isAdmin;
 function lifeTopics(){
  return '<div class="enrichment-grid">'+topics.map(([title,value,example,practice,reference,lesson,pages])=>
    `<article class="surface panel"><h2>${e(title)}</h2><p>${e(value)}</p><p><strong>موقف يومي</strong> · ${e(example)}</p>
    <p><strong>كيف أطبّقها؟</strong> ${e(practice)}</p><small>للمراجعة من القرآن الكريم · ${e(reference)}</small>${lesson?Revision.button(lesson,pages):''}</article>`).join('')+'</div>';
 }
 function image(raw,alt){
  return typeof raw==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(raw)
   ? `<img loading="lazy" src="data:image/jpeg;base64,${raw}" alt="${e(alt)}">` : '';
 }
 const mediaKey=()=>String(++mediaCounter);
 function storedMedia(row){
  const images=Array.isArray(row.images)?row.images:[];
  const entries=Array.isArray(row.media)&&row.media.length?row.media:images.map((_,index)=>({kind:'image',index}));
  return entries.filter(m=>m&&((m.kind==='image'&&Number.isInteger(m.index)&&images[m.index])||(m.kind==='video'&&typeof m.path==='string')||(m.kind==='external'&&typeof m.url==='string')));
 }
 function externalVideo(value){
  try{
   const url=new URL(value);
   if(url.protocol!=='https:'||url.username||url.password)return null;
   let id='';
   if(['youtube.com','www.youtube.com','m.youtube.com'].includes(url.hostname)&&url.pathname==='/watch')id=url.searchParams.get('v')||'';
   else if(url.hostname==='youtu.be')id=url.pathname.slice(1);
   if(/^[A-Za-z0-9_-]{11}$/.test(id))return 'https://www.youtube.com/watch?v='+id;
   if(['vimeo.com','www.vimeo.com'].includes(url.hostname)&&/^\/[0-9]{1,15}$/.test(url.pathname))return 'https://vimeo.com'+url.pathname;
  }catch{}
  return null;
 }
 function videoPlayer(path,title,poster=''){
  return '<div class="steam-video"><video controls playsinline preload="none"'+(poster?' poster="'+e(poster)+'"':'')+' aria-label="'+e(title)+'"></video><button type="button" class="btn btn-outline" data-steam-play data-path="'+e(path)+'">تحميل الفيديو وتشغيله</button></div>';
 }
 function gallery(row){
  const poster=Number.isInteger(row.cover_index)&&row.images?.[row.cover_index]?'data:image/jpeg;base64,'+row.images[row.cover_index]:'';
  return storedMedia(row).map((m,i)=>{
   if(m.kind==='image')return image(row.images[m.index],row.title+'، الصورة '+nf(i+1));
   if(m.kind==='video')return videoPlayer(m.path,row.title+'، الفيديو '+nf(i+1),poster);
   const url=externalVideo(m.url);
   return url?'<a class="btn btn-outline" target="_blank" rel="noopener noreferrer" href="'+e(url)+'">مشاهدة الفيديو الخارجي</a>':'';
  }).join('');
 }
 function resetDraft(){
  for(const item of draft||[])if(item.preview)URL.revokeObjectURL(item.preview);
  draft=null;coverKey=null;
 }
 function ensureDraft(){
  if(draft)return;
  const row=edit||{};
  draft=storedMedia(row).map(m=>({...m,key:mediaKey(),...(m.kind==='image'?{raw:row.images[m.index]}:{})}));
  coverKey=draft.find(m=>m.kind==='image'&&m.index===row.cover_index)?.key||draft.find(m=>m.kind==='image')?.key||null;
 }
 function draftView(){
  ensureDraft();
  return draft.map((m,i)=>{
   let preview='';
   if(m.kind==='image')preview=m.preview?'<img src="'+e(m.preview)+'" alt="معاينة الصورة">':image(m.raw,'معاينة الصورة');
   if(m.kind==='video')preview=m.preview?'<video src="'+e(m.preview)+'" controls playsinline preload="metadata"></video>':videoPlayer(m.path,'معاينة الفيديو');
   if(m.kind==='external')preview='<a href="'+e(externalVideo(m.url)||'#')+'" target="_blank" rel="noopener noreferrer">معاينة الرابط</a>';
   return '<article class="steam-draft-item" data-media-key="'+e(m.key)+'">'+preview+'<div class="steam-draft-actions"><span>'+e(m.file?.name||({image:'صورة',video:'فيديو',external:'فيديو خارجي'}[m.kind]))+'</span>'+
    (m.kind==='image'?'<button type="button" class="btn" data-media-action="cover" data-key="'+e(m.key)+'" aria-pressed="'+(coverKey===m.key)+'">'+(coverKey===m.key?'الغلاف المحدد':'تعيين غلاف')+'</button>':'')+
    '<button type="button" class="btn" data-media-action="up" data-key="'+e(m.key)+'" aria-label="نقل إلى الأعلى" '+(i===0?'disabled':'')+'>↑</button><button type="button" class="btn" data-media-action="down" data-key="'+e(m.key)+'" aria-label="نقل إلى الأسفل" '+(i===draft.length-1?'disabled':'')+'>↓</button><button type="button" class="btn btn-outline" data-media-action="remove" data-key="'+e(m.key)+'">إزالة</button></div></article>';
  }).join('')||'<p class="muted">لم تُضف وسائط بعد. يمكنك نشر إنجاز نصي فقط.</p>';
 }
 function advancedEditor(){
  const row=edit||{};
  return '<form id="steam-editor" class="surface panel" data-media-editor><h3>'+(row.id?'تعديل الإنجاز':'إضافة إنجاز')+'</h3><div class="enrichment-grid"><label>العنوان<input name="title" required maxlength="120" value="'+e(row.title)+'"></label><label>الطالب أو الفريق<input name="team" maxlength="120" value="'+e(row.team)+'"></label><label>التاريخ<input name="date" type="date" value="'+e(row.achievement_date)+'"></label></div><label>الوصف<textarea name="description" required maxlength="2000">'+e(row.description)+'</textarea></label><div class="enrichment-grid"><label>إضافة صور<input id="steam-add-images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><label>إضافة فيديوهات<input id="steam-add-videos" type="file" accept="video/mp4,video/webm" multiple></label></div><p class="muted">حتى خمس صور (8 ميغابايت للصورة) وخمسة فيديوهات (20 ميغابايت للفيديو) وخمسة روابط YouTube أو Vimeo.</p><label>رابط فيديو خارجي<input id="steam-external-url" type="url" placeholder="https://"></label><button type="button" class="btn btn-outline" data-media-action="external">إضافة الرابط</button><div id="steam-draft-list">'+draftView()+'</div><label><input type="checkbox" name="published" '+(row.published?'checked':'')+'> نشر للزوار</label><div id="steam-upload-status" role="status" aria-live="polite"></div><progress id="steam-upload-progress" max="100" value="0" hidden aria-label="تقدم رفع الفيديو"></progress><button type="submit" class="btn btn-primary" '+(loading||savingMedia?'disabled':'')+'>حفظ الإنجاز</button>'+(row.id?'<button type="button" class="btn" data-steam="cancel">إلغاء التعديل</button>':'')+'</form>';
 }
 function refreshDraft(){const list=document.getElementById('steam-draft-list');if(list)list.innerHTML=draftView();}
 function editor(){
  if(mediaReady)return advancedEditor();
  const row=edit||{};
  return `<form id="steam-editor" class="surface panel">
   <h3>${row.id?'تعديل الإنجاز':'إضافة إنجاز'}</h3>
   <div class="enrichment-grid">
   <label>العنوان<input name="title" value="${e(row.title)}" required maxlength="120"></label>
   <label>الطالب أو الفريق<input name="team" value="${e(row.team)}" maxlength="120"></label>
   <label>التاريخ<input name="date" type="date" value="${e(row.achievement_date)}"></label>
   <label>الصور<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
   </div>
   <label>الوصف<textarea name="description" required maxlength="2000">${e(row.description)}</textarea></label>
   ${(row.images||[]).map((img,i)=>`<label><input name="keep" type="checkbox" value="${i}" checked> الاحتفاظ بالصورة ${nf(i+1)}</label>`).join('')}
   <p class="muted">حتى خمس صور بصيغة JPEG أو PNG أو WebP. الحد للملف الأصلي 8 ميغابايت. رفع الفيديو يتطلب تفعيل تحديث الوسائط 025 في Supabase.</p>
   <label><input type="checkbox" name="published" ${row.published?'checked':''}> نشر للزوار</label>
   <button type="submit" class="btn btn-primary" ${loading?'disabled':''}>حفظ الإنجاز</button>
   ${row.id?'<button type="button" class="btn" data-steam="cancel">إلغاء التعديل</button>':''}
  </form>`;
 }
 function steam(){
  const authorized=manage&&admin();
  const shown=authorized?rows:rows.filter(row=>row.published);
  return heroTitle('التكامل المعرفي STEAM','مشاريع تربط التربية الإسلامية بالعلوم والتكنولوجيا والهندسة والفنون والرياضيات')+
   SteamCalculators.view()+
   '<div class="enrichment-grid">'+fields.map(([title,value])=>`<article class="surface panel"><h2>${e(title)}</h2><p>${e(value)}</p></article>`).join('')+'</div>'+
   `<section class="steam-achievements"><h2>الإنجازات</h2>
   ${admin()?'<button class="btn btn-outline" data-steam="manage">'+(authorized?'عرض صفحة الزوار':'إدارة الإنجازات')+'</button>':''}
   ${authorized?editor():''}
   ${message?`<p class="auth-message" role="status">${e(message)}</p>`:''}
   ${loading?'<p role="status">جارٍ تحميل الإنجازات…</p>':''}
   ${shown.length?`<div class="enrichment-grid">${shown.map(row=>`<article class="surface panel">
    <h3>${e(row.title)}</h3><p>${e(row.description)}</p><p><small>${e([row.team,row.achievement_date].filter(Boolean).join(' · '))}</small></p>
    <div class="steam-gallery">${gallery(row)}</div>
    ${authorized?`<p>${row.published?'منشور':'مسودة'}</p><button class="btn" data-steam="edit" data-id="${e(row.id)}">تعديل</button>
    <button class="btn btn-outline" data-steam="delete" data-id="${e(row.id)}">حذف</button>`:''}
   </article>`).join('')}</div>`:loading||message?'':'<p>سيتم إضافة الإنجازات قريبًا.</p>'}</section>`;
 }
 const repaint=()=>{if(S.page==='knowledge')render();};
 async function load(){
  const request=++generation;
  const identity=authState().user?.id;
  loading=true;message='';repaint();
  try{
   const result=await Auth.steamRpc('steam_list',{p_manage:manage&&admin()});
   const capability=admin()?await Auth.steamRpc('steam_media_status').catch(()=>false):false;
   if(request===generation&&identity===authState().user?.id){rows=result;mediaReady=capability===true;}
  }catch(error){
   if(request===generation){rows=[];message=error.message;}
  }finally{if(request===generation){loading=false;repaint();}}
 }
 async function encode(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)throw Error('صيغة الصورة غير مدعومة أو حجمها يتجاوز الحد.');
  const bitmap=await createImageBitmap(file).catch(()=>{throw Error('تعذر قراءة الصورة.');});
  const canvas=document.createElement('canvas');
  try{
   const ratio=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
   canvas.width=Math.max(1,Math.floor(bitmap.width*ratio));
   canvas.height=Math.max(1,Math.floor(bitmap.height*ratio));
   const ctx=canvas.getContext('2d');
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   const encoded=canvas.toDataURL('image/jpeg',0.76).split(',')[1];
   if(!encoded||encoded.length>666664)throw Error('الصورة كبيرة بعد المعالجة. اختر صورة أصغر.');
   return encoded;
  }finally{bitmap.close();}
 }
 async function submitMedia(formElement){
  if(savingMedia||!admin()||!manage)return;
  ensureDraft();
  const form=new FormData(formElement),oldPaths=storedMedia(edit||{}).filter(m=>m.kind==='video').map(m=>m.path);
  const uploaded=[],images=[],media=[];let cover=null,committed=false;
  const status=formElement.querySelector('#steam-upload-status'),bar=formElement.querySelector('#steam-upload-progress');
  const controls=[...formElement.querySelectorAll('input,textarea,button')].filter(el=>!el.disabled);
  controls.forEach(el=>el.disabled=true);savingMedia=true;
  try{
   const files=draft.filter(m=>m.kind==='video'&&m.file);let videoNumber=0;
   for(const m of draft){
    if(m.kind==='image'){
     const index=images.length;
     images.push(m.file?await encode(m.file):m.raw);
     media.push({kind:'image',index});if(m.key===coverKey)cover=index;
    }else if(m.kind==='video'){
     let path=m.path;
     if(m.file){
      videoNumber++;bar.hidden=false;bar.value=0;status.textContent='رفع الفيديو '+nf(videoNumber)+' من '+nf(files.length)+'…';
      path=await Auth.steamUploadVideo(m.file,p=>{bar.value=p;status.textContent='رفع الفيديو '+nf(videoNumber)+' من '+nf(files.length)+' · '+nf(p)+'٪';});
      uploaded.push(path);
     }
     media.push({kind:'video',path});
    }else if(m.kind==='external')media.push({kind:'external',url:m.url});
   }
   status.textContent='حفظ الإنجاز…';
   await Auth.steamRpc('steam_save_media',{p_id:edit?.id||null,p_title:form.get('title'),p_description:form.get('description'),p_date:form.get('date')||null,p_team:form.get('team'),p_published:form.has('published'),p_images:images,p_media:media,p_cover:cover});
   committed=true;
   const removed=oldPaths.filter(path=>!media.some(m=>m.kind==='video'&&m.path===path));
   try{await Auth.steamRemoveVideos(removed);}catch(error){notify(error.message);}
   edit=null;resetDraft();savingMedia=false;await load();notify('تم حفظ الإنجاز.');
  }catch(error){
   if(!committed&&uploaded.length)try{await Auth.steamRemoveVideos(uploaded);}catch{notify('تعذر تنظيف بعض الملفات غير المرتبطة بإنجاز.');}
   status.textContent=error.message;notify(error.message);
  }finally{savingMedia=false;controls.forEach(el=>el.disabled=false);}
 }
 document.addEventListener('change',ev=>{
  if(!admin()||!manage||!mediaReady||savingMedia)return;
  const input=ev.target;
  const kind=input.id==='steam-add-images'?'image':input.id==='steam-add-videos'?'video':null;
  if(!kind)return;
  ensureDraft();
  const files=[...input.files];input.value='';
  if(draft.filter(m=>m.kind===kind).length+files.length>5){notify('الحد الأقصى خمسة ملفات لكل نوع.');return;}
  const types=kind==='image'?['image/jpeg','image/png','image/webp']:['video/mp4','video/webm'];
  const limit=(kind==='image'?8:20)*1024*1024;
  if(files.some(file=>!types.includes(file.type)||!file.size||file.size>limit)){notify('ملف غير مدعوم أو يتجاوز الحد المسموح.');return;}
  for(const file of files){const key=mediaKey();draft.push({kind,key,file,preview:URL.createObjectURL(file)});if(kind==='image'&&!coverKey)coverKey=key;}
  refreshDraft();
 });
 document.addEventListener('click',async ev=>{
  const play=ev.target.closest('[data-steam-play]');
  if(play){
   play.disabled=true;
   try{const video=play.parentElement.querySelector('video');video.src=await Auth.steamVideoUrl(play.dataset.path);play.hidden=true;await video.play().catch(()=>{});}
   catch(error){notify(error.message);play.disabled=false;}
   return;
  }
  const button=ev.target.closest('[data-media-action]');
  if(!button||!admin()||!manage||!mediaReady||savingMedia)return;
  ensureDraft();const action=button.dataset.mediaAction;
  if(action==='external'){
   const field=document.getElementById('steam-external-url'),url=externalVideo(field.value);
   if(!url){notify('أدخل رابط YouTube أو Vimeo صالحًا باستخدام HTTPS.');return;}
   if(draft.filter(m=>m.kind==='external').length>=5){notify('الحد الأقصى خمسة روابط.');return;}
   draft.push({kind:'external',key:mediaKey(),url});field.value='';refreshDraft();return;
  }
  const i=draft.findIndex(m=>m.key===button.dataset.key);if(i<0)return;
  if(action==='remove'){const [item]=draft.splice(i,1);if(item.preview)URL.revokeObjectURL(item.preview);if(coverKey===item.key)coverKey=draft.find(m=>m.kind==='image')?.key||null;}
  if(action==='cover'&&draft[i].kind==='image')coverKey=draft[i].key;
  if(action==='up'&&i>0)[draft[i-1],draft[i]]=[draft[i],draft[i-1]];
  if(action==='down'&&i<draft.length-1)[draft[i+1],draft[i]]=[draft[i],draft[i+1]];
  refreshDraft();
 });
 document.addEventListener('submit',async ev=>{
  if(ev.target.id!=='steam-editor')return;
  ev.preventDefault();
  if(!admin()||!manage||loading)return;
  if(ev.target.hasAttribute('data-media-editor')){await submitMedia(ev.target);return;}
  const form=new FormData(ev.target), button=ev.submitter;
  const editing=edit;
  const files=[...ev.target.elements.images.files];
  const kept=form.getAll('keep').map(i=>editing?.images[Number(i)]);
  if(kept.length+files.length>5){notify('الحد الأقصى خمس صور.');return;}
  button.disabled=true;
  try{
   const images=[...kept,...await Promise.all(files.map(encode))];
   await Auth.steamRpc('steam_save',{p_id:editing?.id||null,p_title:form.get('title'),p_description:form.get('description'),
    p_date:form.get('date')||null,p_team:form.get('team'),p_published:form.has('published'),p_images:images});
   edit=null;await load();
  }catch(error){notify(error.message);}finally{button.disabled=false;}
 });
 document.addEventListener('click',async ev=>{
  if(ev.target.closest('[data-steam-back]')){ev.preventDefault();go('home');return;}
  const btn=ev.target.closest('[data-steam]');
  if(!btn||!admin())return;
  const action=btn.dataset.steam;
  if(action==='manage'){if(savingMedia)return;manage=!manage;edit=null;resetDraft();rows=[];await load();return;}
  if(!manage||loading||savingMedia)return;
  if(action==='edit'){resetDraft();edit=rows.find(row=>row.id===btn.dataset.id)||null;repaint();document.querySelector('#steam-editor')?.scrollIntoView();}
  if(action==='cancel'){edit=null;resetDraft();repaint();}
  if(action==='delete'&&window.confirm('هل تريد حذف هذا الإنجاز وجميع وسائطه؟')){
   btn.disabled=true;
   try{const row=rows.find(r=>r.id===btn.dataset.id);const paths=storedMedia(row||{}).filter(m=>m.kind==='video').map(m=>m.path);await Auth.steamRpc('steam_delete',{p_id:btn.dataset.id});if(paths.length)try{await Auth.steamRemoveVideos(paths);}catch(error){notify(error.message);}edit=null;resetDraft();await load();}
   catch(error){notify(error.message);}finally{btn.disabled=false;}
  }
 });
 return {steam,lifeTopics,load};
})();
