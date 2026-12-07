// Alternate boards use the same textbook prompt, key, explanation and page as the arcade card.
function yearOneGameContent(bank){
 const rows=[];
 for(const item of bank.filter(q=>q.lesson.startsWith('s1_'))){
  const answer=item.options[item.correct],unit=item.lesson.split('_l')[0];
  const options=item.options.map((text,i)=>({id:'o'+i,text}));
  const base={id:'activity_'+item.id,unit_id:unit,lesson_id:item.lesson,difficulty:item.level,topic:item.lesson,prompt:item.prompt,explanation:item.explanation,source:{printed_pages:item.pages},type:'multiple_choice',payload:{options},answer:{option_id:options[item.correct].id}};
  const push=(games,card)=>{for(const game of games)rows.push({game,card});};
  push([0,2,3,5,6,10],base);
  if(/الدليل|دليل|استدل|يدل قوله|يدل قول|قوله تعالى|قوله ﷺ/.test(item.prompt))push([11],base);
  const yes=rows.length%2===0,choice=item.options[yes?item.correct:(item.correct+1)%4];
  push([4],{...base,id:base.id+'_bool',type:'true_false',prompt:item.prompt+' — هل الإجابة «'+choice+'» صحيحة؟',payload:{},answer:{value:yes}});
  const matching=(id,left,right)=>({...base,id,type:'matching',payload:{left:left.map((text,i)=>({id:'l'+i,text})),right:right.map((text,i)=>({id:'r'+i,text}))},answer:{pairs:left.map((_,i)=>({left_id:'l'+i,right_id:'r'+i}))}});
  if(answer!==item.explanation)push([1,8,12],matching(base.id+'_pairs',[item.prompt,'تفسير الإجابة'],[answer,item.explanation]));
  const term=answer.split(/\s+/).find(word=>/^[\u0621-\u064a]{3,12}$/.test(word.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g,'')));
  if(term){const clue=item.prompt+' — '+answer.replace(term,'(…)');push([7,9],{...matching(base.id+'_term',[term],[clue]),term});}
 }
 return rows;
}
