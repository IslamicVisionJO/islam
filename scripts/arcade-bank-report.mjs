import {readFile, writeFile} from 'node:fs/promises';

const bank = JSON.parse(await readFile(new URL('../public/arcade/bank.json', import.meta.url)));
const levels = ['easy','medium','hard'];
const rows = bank.lessons.map(lesson => {
  const items = bank.questions.filter(q => q.lesson === lesson.id);
  const counts = levels.map(level => items.filter(q => q.level === level).length);
  const missing = counts.reduce((sum, count) => sum + Math.max(0, 30-count), 0);
  return [lesson.semester,lesson.unitTitle,lesson.title,...counts,missing];
});
const gap = rows.reduce((sum,row) => sum+row.at(-1),0);
const text = [
  '# تغطية بنك أسئلة الأركيد',
  '',
  `يضم البنك المشترك ${bank.questions.length} سؤال اختيار من متعدد. تتضمن الخيارات إجابة واحدة مع تفسير ورقم الصفحة المطبوعة. يبيّن الجدول رصيد كل نطاق من الهدف المطلوب، وهو ثلاثون سؤالًا في كل مستوى. تبقى ${gap} خانة للوصول إلى الهدف عبر جميع الدروس والمستويات.`,
  '',
  'احتُفظ بالأسئلة المحررة سابقًا. وأضيفت أسئلة السنة الثانية من قسم الألعاب في إصدار البنك الذي أقرّه صاحب المشروع، باختيار السجلات ذات التحقق من المصدر والإجابة وصفحات ضمن الدرس. أضيفت أيضًا أسئلة إكمال من قسم الألعاب لها أربعة خيارات ومفتاح واحد، و٢٠ سؤالًا من السنة الأولى بعد مقابلة الإجابات بمقاطع من الصفحات المعنية في كتاب الطالب. الاعتماد المستقل من معلّم غير موثّق لهذه الإضافات.',
  '',
  'يحمل كل سجل معرفًا ثابتًا ومفتاح الدرس ورقم الإجابة ضمن الخيارات الأربعة. يشير الفصل الأول إلى السنة الأولى BTEC في واجهة المشروع، والفصل الثاني إلى السنة الثانية. تظهر الأسئلة في الألعاب الأربع من الملف نفسه.',
  '',
  '| الفصل | الوحدة | الدرس | سهل | متوسط | صعب | النقص |',
  '|---|---|---|---:|---:|---:|---:|',
  ...rows.map(row => '| '+row.join(' | ')+' |'),
  ''
].join('\n');
await writeFile(new URL('../ARCADE_QUESTION_COVERAGE.md', import.meta.url),text);
