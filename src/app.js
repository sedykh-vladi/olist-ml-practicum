const DATA = JSON.parse(document.getElementById('project-data').textContent);
const BASE = 'https://github.com/astsaryov-beep/ml_ai_course_gsb_hse/blob/' + DATA.commit + '/final_project/delivery_delay_prediction/';
const AUTHORS = Object.fromEntries(PARTS.map(p=>[p.id,p]));
const TITLES = {'Правило':'Экспертное правило',LR:'Логистическая регрессия',RF:'Случайный лес',HGB:'Градиентный бустинг'};
const asTitle = x => TITLES[x] || x;
const byId = id => document.getElementById(id);
const e = x => String(x ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const n = (value, digits=0) => value === null || !Number.isFinite(Number(value)) ? '—' :
  new Intl.NumberFormat('ru-RU',{maximumFractionDigits:digits,minimumFractionDigits:digits}).format(Number(value));
const pct = (value,digits=2) => value === null ? '—' : n(value,digits)+'%';
const sign = (value,digits=2) => (value > 0 ? '+' : '')+n(value,digits);
const num = (id,label,value,min,max,step=1) => ({id,label,value,min,max,step,type:'number'});
const choose = (id,label,value,options) => ({id,label,value,options,type:'select'});
const dateField = (id,label,value) => ({id,label,value,type:'date'});
const textField = (id,label,value) => ({id,label,value,type:'text'});
const lab = (title,type,desc,fields,render) => ({title,type,desc,fields,render});
const exact = 'Командный ноутбук';
const real = 'Реальные заказы Olist';
const sample = 'Учебный пример';
const calc = 'Сценарный пересчёт';

function stats(values) {
  return '<div class="stats">'+values.map(([label,value])=>'<div class="stat"><strong>'+e(value)+'</strong><small>'+e(label)+'</small></div>').join('')+'</div>';
}
function note(value) {return '<p class="note">'+e(value)+'</p>';}
function grid(headers, rows, highlight=-1) {
  return '<div class="tabular" tabindex="0" role="region" aria-label="Таблица результатов"><table><thead><tr>'+headers.map(v=>'<th scope="col">'+e(v)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map((row,i)=>'<tr'+(i===highlight?' class="highlight"':'')+'>'+row.map((v,j)=>j===0?'<th scope="row">'+e(v)+'</th>':'<td>'+e(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function bars(values, format = v=>n(v,1), max = null) {
  const clean=values.filter(v=>v[1]!==null&&Number.isFinite(v[1]));
  const largest=Math.max(...clean.map(v=>Math.abs(v[1])),1e-6);
  const order=10**Math.floor(Math.log10(largest));
  const peak=max||Math.ceil(largest/order)*order;
  const signed=clean.some(v=>v[1]<0);
  const ticks=signed?[-peak,0,peak]:[0,peak/2,peak];
  const rows=clean.map(([label,value,variant])=>{
    const width=Math.min(Math.abs(value)/peak,1)*(signed?50:100);
    const left=signed?(value<0?50-width:50):0;
    const style='width:'+width+'%;left:'+left+'%';
    return '<div class="bar-row"><span class="bar-label">'+e(label)+'</span><span class="track'+(signed?' signed':'')+'" aria-hidden="true"><span class="fill '+(value<0?'negative':variant||'')+'" style="'+style+'"></span></span><span class="bar-value">'+e(format(value))+'</span></div>';
  }).join('');
  return '<div class="bars"><div class="axis" aria-hidden="true"><div class="axis-scale">'+ticks.map(tick=>'<span>'+e(format(tick).replace(/ (BRL|с|км\/день)$/, '').replace(/,00(?=%|$)/,''))+'</span>').join('')+'</div></div>'+rows+'</div>';
}
function money(checks,hits,totalLate,orders,ml,params) {
  const avoided=hits*params.damage*params.q/100;
  const control=checks*params.check;
  const scoring=ml&&checks>0?orders*params.ml:0;
  return {avoided,control,scoring,effect:avoided-control-scoring,cost:totalLate*params.damage-avoided+control+scoring};
}
const economicFields = () => [
  num('q','Предотвращаемая доля, %',50,0,100,1),num('damage','Потери за задержку, BRL',100,0,5000,1),
  num('check','Проверка и действия, BRL',5,0,1000,.1),num('ml','Оценка заказа ML, BRL',.1,0,100,.01)
];
const phases = [['train','Train · 2017'],['val','Validation · январь'],['refit','Refit · история до апреля'],['test','Test · апрель–июль']];
const names = {SP:'Сан-Паулу',RJ:'Рио-де-Жанейро',MG:'Минас-Жерайс',RS:'Риу-Гранди-ду-Сул',PR:'Парана'};
const phaseLabels = {train:'Обучение',validation:'Январь',test:'Апрель–июль'};
const modelOptions = [['LR','Логистическая регрессия'],['RF','Случайный лес'],['HGB','Градиентный бустинг']];
function dailyCounts(days,budget,variant) {
  const tenth=Math.round(budget*10);
  let orders=0,late=0,checks=0,hits=0,random=0;
  for(const [day,nOrders,nLate,...variants] of days) {
    const k=Math.floor(nOrders*tenth/1000);
    orders+=nOrders;late+=nLate;checks+=k;hits+=variants[variant][k];random+=nLate*k/nOrders;
  }
  return {orders,late,checks,hits,random,whole:Math.floor(orders*tenth/1000)};
}
function dailyLab(p) {
  const days=DATA.daily[p.period].filter(d=>p.month==='all'||d[0].startsWith(p.month));
  if(!days.length)return note('В выбранном месяце у этой выборки нет заказов.');
  const pick=Number(p.formula);
  const current=dailyCounts(days,p.budget,pick);
  const changed=pick!==0||p.budget!==10;
  const prior=changed?dailyCounts(days,10,0):null;
  const {orders,late,checks,hits,random,whole}=current;
  const recall=late?100*hits/late:0;
  return stats([['Заказов в периоде',n(orders)],['Сумма дневных мест',n(checks)],['Найдено задержек',n(hits)+' / '+n(late)],['Recall',pct(recall)]])
    +bars([['По правилу',hits],['Случайно, ожидаемо',random,'secondary']],v=>n(v,1))
    +(changed?compareNote('К правилу при 10% за тот же период',
      sign(checks-prior.checks,0)+' проверок · '+sign(hits-prior.hits,0)+' задержек в списке'):'')
    +note('При одном квотировании на весь период получились бы '+n(whole)+' мест. Дневное округление даёт на '+n(whole-checks)+' меньше.');
}
function compareNote(head,description) {
  return '<div class="comparison-note"><span>'+e(head)+'</span><strong>'+e(description)+'</strong></div>';
}
function compare(p) {
  const key=p.period || 'test';
  const base=key==='val'?DATA.vals:DATA.test;
  const rows=Object.entries(base).map(([m,r])=>({model:asTitle(m),...r}));
  const metric=p.metric;
  const descending=!['train','refit'].includes(metric);
  rows.sort((a,b)=>(descending ? (b[metric]??-Infinity)-(a[metric]??-Infinity) : (a[metric]??Infinity)-(b[metric]??Infinity)));
  let format=v=>pct(v);
  if(metric==='ap')format=v=>n(v,3);
  if(metric==='hits')format=v=>n(v);
  if(!descending)format=v=>n(v,2)+' с';
  return bars(rows.map(r=>[r.model,r[metric],r.model==='Экспертное правило'?'secondary':'']),format)
    +grid(['Метод','Recall','Precision','Выявлено','AP','Train, с','Refit, с'],
      rows.map(r=>[r.model,pct(r.recall),pct(r.precision),n(r.hits),n(r.ap,3),n(r.train??null,2),n(r.refit??null,2)]))
    +note(key==='val'?'Январь используется для выбора. На каждом способе было по 687 проверок.':'На тесте при лимите 10% у всех методов одинаковые 2 087 проверок. Данные теста показывают итоговую оценку выбранных решений.');
}
function modelGrid(family) {
  return lab('Подбор параметров на январе',exact,
    'Таблица переключает результаты сохранённых вариантов с 19 исходными полями.',
    [choose('family','Семейство',family,modelOptions),choose('variant','Вариант сетки','1',[['0','Первая настройка'],['1','Вторая настройка'],['2','Третья настройка']]),choose('metric','Показать','recall',[['recall','Recall@10%'],['ap','Average Precision'],['seconds','Время fit']])],
    p=>{
      const rows=DATA.grid.filter(r=>r.model===p.family);
      const format=p.metric==='recall'?v=>pct(v):p.metric==='ap'?v=>n(v,3):v=>n(v,2)+' с';
      const best=rows.reduce((a,b)=>a.recall>b.recall?a:b);
      const chosen=rows[Number(p.variant)];
      return stats([['Выбранный параметр',chosen.setting],['Результат',format(chosen[p.metric])]]) + bars(rows.map(r=>[r.setting,r[p.metric],r===chosen?'':'secondary']),format)
        +grid(['Параметр','Выявлено','Recall','AP','Train, с'],rows.map(r=>[r.setting,n(r.hits),pct(r.recall),n(r.ap,3),n(r.seconds,3)]),rows.indexOf(chosen))
        +note('По Recall в январе выбрали '+best.setting+'. Величины взяты из одного командного прогона.');
    });
}
const economics = lab('Издержки и эффект',calc,'Исторические числа проверок и попаданий берутся из итогового прогона. Меняй стоимость и эффективность, чтобы пересчитать сценарий в BRL.',
 [choose('mode','Режим сравнения','locked',[['locked','Лимиты, выбранные в январе'],['same','Равный дневной лимит 10%']]),...economicFields()],
 p=>{
   const universe=887*p.damage;
   const source = p.mode==='same'?[DATA.policies.locked[0],...DATA.policies.same]:DATA.policies.locked;
   const defaults={damage:100,q:50,check:5,ml:.1};
   const rows=source.map(row=>{
     const electedMl=row.name==='Случайный лес';
     const effect=money(row.checked,row.hits,887,21369,electedMl,p);
     const baseline=money(row.checked,row.hits,887,21369,electedMl,defaults);
     return {...row,computed:effect,delta:effect.effect-baseline.effect};
   });
   const changed=Object.keys(defaults).some(key=>p[key]!==defaults[key]);
   return stats([['Издержки без контроля',n(universe,2)+' BRL'],['Наименьшие издержки',rows.slice().sort((a,b)=>a.computed.cost-b.computed.cost)[0].name]])
       +bars(rows.map(row=>[row.name,row.computed.effect]),v=>sign(v)+' BRL')
       +grid(['Стратегия','Лимит','Проверки','Выявлено','Издержки, BRL','Эффект, BRL'],
          rows.map(row=>[row.name,pct(row.budget,1),n(row.checked),n(row.hits),n(row.computed.cost,2),sign(row.computed.effect)]))
       +(changed?compareNote('Изменение эффекта к исходным ценам',rows.slice(1).map(row=>row.name+' '+sign(row.delta)+' BRL').join(' · ')):'')
       +note('Эффект считается относительно отсутствия дополнительных проверок.');
 });
const labs = {
  clock:lab('Очередь контроля',sample,'Сколько заказов попадёт в список на следующее утро при заданном потолке?',
    [num('orders','Подтверждённых вчера',184,0,2000),num('budget','Дневной лимит, %',10,0,10,.1)],p=>{
    const checked=Math.floor(p.orders*p.budget/100+1e-12);
    return stats([['Подтверждено',n(p.orders)],['Логист получит',n(checked)],['Останутся за пределами списка',n(p.orders-checked)]])
      +bars([['Проверить',checked],['Остальные',p.orders-checked,'secondary']],v=>n(v),p.orders||1)
      +note('Заказы сортируются по score. Логист работает с верхней частью рейтинга.');
  }),
  date:lab('Разметка и дата доступности',sample,'Проверь, как обещание, факт и дата среза меняют доступность результата.',
    [dateField('promised','Обещана доставка','2018-01-03'),dateField('delivered','Дата фактической доставки','2018-01-06'),dateField('cutoff','Дата среза обучения','2018-01-01')],p=>{
    const end=new Date(p.promised+'T00:00:00Z');
    end.setUTCDate(end.getUTCDate()+1);
    const next=end.toISOString().slice(0,10);
    const known=p.delivered<next?p.delivered:next;
    const late=p.delivered>p.promised;
    return stats([['Метка',late?'1 · задержка':'0 · в срок'],['День доступности метки',known],['На дату среза',known<p.cutoff?'Известна':'Ещё недоступна']])
      +note('Тренажёр показывает только календарные даты. В notebook используются точные метки времени и строгая граница < даты среза.');
  }),
  population:lab('Проверка знаменателя',sample,'Значения по умолчанию взяты из Olist. При изменении вводов это расчёт для выбранной тобой условной выборки.',
    [num('orders','Подходящих заказов',85321,1,1000000),num('late','Задержек',5986,0,1000000)],p=>{
    if(p.late>p.orders)return '<p class="error">Число задержек должно быть не больше числа заказов.</p>';
    const proportion=100*p.late/p.orders;
    return stats([['Доля задержек',pct(proportion,1)],['Accuracy ответа «в срок»',pct(100-proportion,1)]])
      +bars([['С задержкой',proportion],['В срок',100-proportion,'secondary']],v=>pct(v,1),100);
  }),
  leak:lab('Допуск признака',sample,'Классифицируй поле по моменту доступности и посмотри, как оно используется.',
    [choose('field','Поле','distance',[['distance','Среднее расстояние'],['state','Штат покупателя'],['promised','Обещанный срок'],['delivered','Фактическая дата доставки'],['late','Метка задержки'],['id','Идентификатор заказа'],['maturity','Момент зрелости метки']])],p=>{
      const allowed=['distance','state','promised'].includes(p.field);
      const use={distance:'Известное к подтверждению расстояние',state:'Доступный штат покупателя',promised:'Обещание в момент подтверждения',delivered:'Разметка и проверка качества',late:'Цель обучения и проверки',id:'Связь строк и разрешение равных score',maturity:'Граница допустимых обучающих меток'};
      return stats([['Входит в X',allowed?'Да':'Нет'],['Роль',use[p.field]]]);
  }),
  split:lab('Выборка и её назначение',exact,'Выбери этап, чтобы увидеть его размер, временную границу и роль.',
    [choose('phase','Этап','val',phases)],p=>{
    const info={train:[41237,'До 01.01.2018','Обучение на известных исходах'],val:[6991,'01–31.01.2018','Выбор модели и лимитов'],refit:[60826,'До 01.04.2018','Повторный fit с зафиксированными настройками'],test:[21369,'01.04–31.07.2018','Оценка после выбора']};
    const row=info[p.phase];
    return stats([['Заказов',n(row[0])],['Граница периода',row[1]]])
      +bars(phases.map(([k,label])=>[label,info[k][0],k===p.phase?'':'secondary']),v=>n(v))
      +note(row[2]+'. Train и refit включают только метки, уже известные к срезу.');
  }),
  daily:lab('Реальный дневной отбор',real,'Пересчёт по датам и фактическим исходам с сохранёнными порядками правила. Формула с минимумом 1 день воспроизводит базовый вариант.',
    [choose('period','Выборка','test',[['val','Январь 2018'],['test','Апрель–июль 2018']]),
     choose('month','Детализация','all',[['all','Весь выбранный период'],['2018-01','Январь'],['2018-04','Апрель'],['2018-05','Май'],['2018-06','Июнь'],['2018-07','Июль']]),
     num('budget','Дневной лимит, %',10,0,10,.1),
     choose('formula','Ранжирование','0',[['0','Расстояние / срок, минимум 1 день'],['1','Расстояние / срок, минимум 3 дня'],['2','Расстояние / срок, минимум 7 дней'],['3','Только расстояние']])],dailyLab),
  metrics:lab('Что меняется при другом числе попаданий',sample,'По умолчанию числа соответствуют правилу на тесте при 10%. Меняй число попаданий или объём очереди.',
    [num('orders','Всего заказов',21369,1,1000000),num('late','Всего задержек',887,0,1000000),
     num('checked','Проверок',2087,0,1000000),num('hit','Задержек в списке',259,0,1000000)],p=>{
    const fp=p.checked-p.hit,fn=p.late-p.hit,tn=p.orders-p.hit-fp-fn;
    if(p.hit>p.checked||p.hit>p.late||p.checked>p.orders||p.late>p.orders||tn<0)
      return '<p class="error">С этими числами группы пересекаются или выходят за размер выборки.</p>';
    return stats([['Recall',p.late?pct(p.hit/p.late*100):'—'],['Precision',p.checked?pct(p.hit/p.checked*100):'—'],['Проверок на задержку',p.hit?n(p.checked/p.hit,2):'—']])
      +grid(['Отбор','Задержка','В срок'],[['Проверен · TP / FP',n(p.hit),n(fp)],['Вне списка · FN / TN',n(fn),n(tn)]])
      +bars([['Выявлены',p.hit],['Пропущены',fn,'negative']],v=>n(v),p.late||1);
  }),
  feature:lab('Два производных признака',calc,'Пересчитай формулы из кода для введённых параметров заказа.',
    [num('km','Среднее расстояние, км',850,0,5000,1),num('days','Обещанный срок, дней',20,-5,180,.1),
     num('freight','Фрахт, BRL',40,0,10000,.1),num('items','Число товаров',3,0,200)],
    p=>stats([['Темп доставки, км/день',n(p.km/Math.max(1,p.days),2)],['Фрахт на товар, BRL',n(p.freight/Math.max(1,p.items),2)]])
      +bars([1,5,10,20,40].map(d=>['Обещание '+d+' дн.',p.km/d,d===p.days?'':'secondary']),v=>n(v,1)+' км/день')
      +note('Дни и количество товаров ограничены снизу единицей. Столбцы показывают, как делитель меняет темп доставки.')),
  features:lab('Каталог исходных полей',exact,'Исследуй поля из зафиксированной конфигурации модели.',
    [choose('kind','Тип','all',[['all','Все 19'],['numeric','16 числовых'],['categorical','3 категориальных']])],
    p=>{
      const fields=p.kind==='numeric'?DATA.features.slice(0,16):p.kind==='categorical'?DATA.features.slice(16):DATA.features;
      const desc={promised_days_from_approval:'Обещанное число дней от подтверждения',approval_lag_hours:'Часы от покупки до подтверждения',purchase_weekday:'День недели покупки',purchase_hour:'Час покупки',item_count:'Число товаров',distinct_product_count:'Число разных товаров',seller_count:'Число продавцов',total_price:'Стоимость товаров, BRL',total_freight:'Общий фрахт, BRL',mean_product_weight_g:'Средний вес, г',max_product_weight_g:'Максимальный вес, г',total_product_volume_cm3:'Суммарный объём, см³',mean_distance_km:'Среднее расстояние, км',max_distance_km:'Максимальное расстояние, км',same_state_item_share:'Доля товаров из того же штата',freight_to_price_ratio:'Отношение фрахта к стоимости',customer_state:'Штат покупателя',any_seller_state:'Штат продавца',primary_product_category:'Категория основного товара'};
      return grid(['Поле','Смысл'],fields.map(f=>[f,desc[f]||'Исходный признак']));
  }),
  prep:lab('Один заказ через предобработку',sample,'Учебные категории и статистики показывают те же операции, что и Pipeline.',
    [textField('raw','Расстояние, пусто = пропуск',''),num('median','Медиана train',420,0,10000),
     num('mean','Среднее train',500,0,10000),num('std','Стандартное отклонение',250,.01,10000,.01),
     choose('category','Штат','SP',[['SP','Сан-Паулу (SP)'],['MG','Минас-Жерайс (MG)'],['other','Новый штат'],['missing','Пропуск']])],p=>{
    const cleaned=p.raw.trim();
    const raw=cleaned?Number(cleaned.replace(',','.')):p.median;
    if(!Number.isFinite(raw)||raw<0)return '<p class="error">Укажи число или оставь расстояние пустым.</p>';
    const z=(raw-p.mean)/p.std;
    return stats([['Заполненное число',n(raw,2)],['Для LR после scaler',n(z,2)],['Для деревьев',n(raw,2)]])
      +grid(['Столбец one-hot','Значение'],[['state_SP',p.category==='SP'?1:0],['state_MG',p.category==='MG'?1:0],['state_missing',p.category==='missing'?1:0]])
      +note(p.category==='other'?'У нового штата все три значения one-hot равны 0.':'Показано учебное кодирование двух известных штатов и пропуска.');
  }),
  logit:lab('Сигмоида и коэффициенты',sample,'Введи условные веса, чтобы увидеть изменение scores. Это демонстрация формулы логистической регрессии.',
    [num('x','Стандартизированный признак',1,-5,5,.1),num('w','Вес признака',1.4,-5,5,.1),num('bias','Свободный член',-2,-7,7,.1)],p=>{
    const xs=Array.from({length:61},(_,i)=>-5+i/6);
    const sigmoid=x=>100/(1+Math.exp(-(p.w*x+p.bias)));
    return stats([['Линейный балл',n(p.w*p.x+p.bias,2)],['Вычисленная вероятность',pct(sigmoid(p.x))]])
      +'<canvas class="chart" width="720" height="210" data-curve="'+e(JSON.stringify(xs.map(sigmoid)))+'" data-x="'+e(p.x)+'" aria-label="График сигмоиды, от −5 до +5 по оси признака"></canvas>'
      +note('Горизонтальная ось — стандартизированный признак от −5 до +5. Вертикальная — 0–100%. Точка соответствует введённому значению.');
  }),
  rank:lab('Очередь условных заказов',sample,'Поменяй лимит или score заказа А. Отбор использует только ранг.',
    [num('take','Мест в списке',2,0,5),num('score','Score заказа А',.24,0,1,.01)],p=>{
    const rows=[['А',p.score],['Б',.34],['В',.18],['Г',.11],['Д',.09]].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'ru'));
    return grid(['Заказ','Score','Решение'],rows.map(([id,score],i)=>[id,n(score,2),i<p.take?'Проверить':'Вне списка']))
      +bars(rows.map(([id,score],i)=>['Заказ '+id,score,i<p.take?'':'secondary']),v=>n(v,2),1);
  }),
  grid:modelGrid('LR'),
  'grid-rf':modelGrid('RF'),
  'grid-hgb':modelGrid('HGB'),
  experiments:lab('Парные эксперименты',exact,'Сравниваем базовый вариант и изменение. Чтобы не смешивать эффекты, каждый эксперимент меняет один фактор.',
    [choose('family','Семейство','RF',modelOptions),choose('change','Изменение','features',[['features','Два производных признака'],['balance','Веса классов LR']])],p=>{
    const row=DATA.experiments.find(r=>r.model===p.family&&(p.change==='balance'?r.change.includes('class_weight'):!r.change.includes('class_weight')));
    if(!row)return note('Веса классов в этой серии проверялись только для логистической регрессии. Выбери LR или другое изменение.');
    return stats([['Разница Recall',sign(row.after-row.before)+' п.п.'],['Время fit после изменения',n(row.seconds,2)+' с']])
       +bars([['Исходный вариант',row.before,'secondary'],['После изменения',row.after]],v=>pct(v),35);
  }),
  lock:lab('Что было зафиксировано перед тестом',exact,'Переключай элементы конфигурации и сверяй их назначение.',
    [choose('mode','Часть конфигурации','model',[['model','Модель и признаки'],['policy','Операционные лимиты'],['validation','Выбор на январе']])],p=>{
    if(p.mode==='model')return grid(['Настройка','Выбор'],[['Семейство','Случайный лес'],['max_depth','16'],['n_estimators','100'],['min_samples_leaf','10'],['Исходных полей','19'],['Seed','42']]);
    if(p.mode==='policy')return stats([['Правило',pct(DATA.policy.rule_budget*100,1)],['Случайный лес',pct(DATA.policy.ml_budget*100,1)]])+note('Это лимиты с наименьшими сценарными издержками на январе.');
    return bars(Object.entries(DATA.vals).map(([name,value])=>[asTitle(name),value.recall,name==='RF'?'':'secondary']),v=>pct(v),35);
  }),
  comparison:lab('Сравнение моделей',exact,'Здесь переключаются таблицы одной опубликованной оценки. Менять настройки по тесту в итоговом эксперименте не предусмотрено.',
    [choose('period','Выборка','test',[['test','Апрель–июль'],['val','Январь']]),
     choose('metric','Показать в графике','recall',[['recall','Recall@10%'],['precision','Precision@10%'],['ap','Average Precision'],['hits','Найдено задержек']])],compare),
  'comparison-time':lab('Длительность обучения',exact,'Секунды из сохранённого прогона. Сравни свойство одного этапа у разных алгоритмов.',
    [choose('metric','Этап','train',[['train','Train'],['refit','Refit']])],compare),
  budget:lab('Подбор бюджета на январе',calc,'Пересчёт использует реальные числа проверок и попаданий для пяти сохранённых лимитов. При равенстве выигрывает меньший лимит.',
    economicFields(),p=>{
    const groups=Object.entries(DATA.budgets).map(([key,rows])=>{
      const strategy=key==='rf'?'Случайный лес':'Экспертное правило';
      const options=rows.map(row=>({...row,...money(row.checked,row.hits,397,6991,key==='rf',p)}));
      const best=[...options].sort((a,b)=>(b.effect-a.effect)||(a.budget-b.budget))[0];
      return {title:strategy,options,best};
    });
    return stats(groups.map(g=>['Выбранный лимит · '+g.title,pct(g.best.budget,1)]))
      +grid(['Стратегия','Минимальная предотвратимость для выбранного лимита'],groups.map(g=>[g.title,g.best.hits&&p.damage?pct((g.best.control+g.best.scoring)/(g.best.hits*p.damage)*100,1):'—']))
      +groups.map(g=>'<h3>'+e(g.title)+'</h3>'+bars(g.options.map(row=>[pct(row.budget,1),row.effect,row===g.best?'':'secondary']),v=>sign(v)+' BRL'))
      +note('Положительный эффект — условная экономия. Нулевой бюджет всегда имеет эффект 0.');
  }),
  scenario:economics,
  diag:lab('Один лес на train и на январе',exact,'Сопоставь один и тот же Pipeline на обучающих и более поздних заказах.',
    [choose('metric','Метрика','recall',[['recall','Recall@10%'],['precision','Precision@10%'],['ap','Average Precision']])],p=>{
    return bars(DATA.diagnostics.map(r=>[r.model+' · '+phaseLabels[r.period],r[p.metric],r.model==='Правило'?'secondary':'']),p.metric==='ap'?v=>n(v,3):v=>pct(v),p.metric==='ap'?1:60)
      +grid(['Модель и выборка','Recall','Precision','Задержек'],DATA.diagnostics.map(r=>[r.model+' · '+phaseLabels[r.period],pct(r.recall),pct(r.precision),n(r.late)]));
  }),
  'trends-week':lab('Динамика леса по неделям',exact,'Посмотри, как меняется рисунок при переходе от Recall к числу задержек и попаданий.',
    [choose('metric','Метрика','recall',[['recall','Recall'],['precision','Precision'],['hits','Найдено'],['late','Всего задержек']])],
    p=>trend(DATA.weeks,p.metric)),
  'trends-month':lab('Качество на тесте по месяцам',exact,'Выбери стратегию и метрику для апреля–июля.',
    [choose('model','Стратегия','Случайный лес',[['Случайный лес','Случайный лес'],['Правило','Экспертное правило']]),
     choose('metric','Метрика','recall',[['recall','Recall'],['precision','Precision'],['hits','Найдено'],['late','Всего задержек']])],
    p=>trend(DATA.months.filter(r=>r.model===p.model),p.metric)),
  regions:lab('Разброс качества по штатам',exact,'Выбери период и метрику. Остальные штаты объединены так же, как в ноутбуке.',
    [choose('period','Период','test',[['val','Январь'],['test','Апрель–июль']]),
     choose('metric','Метрика','recall',[['recall','Recall'],['precision','Precision'],['coverage','Охват штата'],['share','Доля всех проверок']])],p=>{
    const rows=[...DATA.regions[p.period]].sort((a,b)=>(b[p.metric]??-1)-(a[p.metric]??-1));
    return bars(rows.map(r=>[names[r.state]||r.state,r[p.metric]]),v=>pct(v,1))
      +grid(['Штат','Заказов','Задержек','Найдено','Проверок','Recall','Охват'],rows.map(r=>[names[r.state]||r.state,n(r.orders),n(r.late),n(r.hits),n(r.checked),pct(r.recall,1),pct(r.coverage,1)]));
  }),
  importance:lab('Глобальная важность по SHAP',exact,'Меняй длину списка. На графике среднее абсолютное значение вклада × 100.',
    [num('top','Сколько признаков показать',6,1,19)],p=>bars(DATA.importance.slice(0,p.top),v=>n(v,2),1.1)),
  shap:lab('Вклады признаков в score',exact,'Знаки и округлённые значения взяты из двух январских примеров. «Прочие вклады» сводят показанные округлённые вклады с опубликованным score.',
    [choose('example','Пример','high',[['high','Сан-Паулу → Алагоас'],['low','Гояс → Минас-Жерайс']])],p=>{
    const high=p.example==='high';
    const score=high?.224:.009, background=.049;
    const contributions=high?[['Штат покупателя',7.2],['Среднее расстояние',4.4],['Максимальное расстояние',3.2],['Обещанный срок',-.7],['Максимальный вес',-.1]]
       :[['Штат покупателя',-1],['Обещанный срок',-1],['Штат продавца',-.5],['Доля товаров из того же штата',.1]];
    const other=100*(score-background)-contributions.reduce((sum,r)=>sum+r[1],0);
    return stats([['Score',n(score,3)],['Средний score фона',n(background,3)],['Доставка',high?'В срок · проверен':'В срок · вне списка']])
      +bars([...contributions,['Прочие вклады',other,'secondary']],v=>sign(v,1),8)
      +note('Вклады показаны в шкале score × 100. Они описывают работу модели для выбранного заказа.');
  }),
  pilot:lab('Мини-пилот с двумя группами',sample,'Введи размеры и число задержек для обычного процесса и контроля. Это иллюстрация измерения долей.',
    [num('baseN','Заказов · обычный процесс',500,1,100000),num('baseLate','Задержек · обычный процесс',30,0,100000),
     num('treatN','Заказов · контроль',500,1,100000),num('treatLate','Задержек · контроль',22,0,100000)],p=>{
    if(p.baseLate>p.baseN||p.treatLate>p.treatN)return '<p class="error">Задержек должно быть не больше заказов в каждой группе.</p>';
    const base=100*p.baseLate/p.baseN,treat=100*p.treatLate/p.treatN;
    return stats([['Разница долей',sign(treat-base)+' п.п.'],['Размеры групп',n(p.baseN)+' / '+n(p.treatN)]])
     +bars([['Обычный процесс',base,'secondary'],['Контроль',treat]],v=>pct(v))
     +note('Для вывода об эффекте важны сопоставимость групп, достаточный объём и условия назначения проверки.');
  }),

  quiz:lab('План ответа на защите',sample,'Выбери длительность. Потренируй ответ по четырём пунктам, затем проверь себя на вопросах ниже.',
    [choose('duration','Время на ответ','60',[['30','30 секунд'],['60','60 секунд'],['90','90 секунд']])],p=>{
    const total=Number(p.duration);
    const blocks=[['Ограничение и метрика',.2],['Признаки и эксперименты',.3],['Январский выбор и тест',.3],['Практический вывод',.2]];
    return bars(blocks.map(([label,share])=>[label,total*share]),v=>n(v)+' с',total*.4)
       +note('Назови по одному факту для каждого блока. Например, на тесте лес нашёл 238 задержек, правило — 259.');
  })
};
function trend(rows,metric) {
  const fmt=['recall','precision'].includes(metric)?v=>pct(v,1):v=>n(v);
  return bars(rows.map(r=>[r.period,r[metric]]),fmt)
    +grid(['Период','Проверок','Найдено','Задержек','Recall','Precision'],rows.map(r=>[r.period,n(r.checked),n(r.hits),n(r.late),pct(r.recall,1),pct(r.precision,1)]));
}
const projectLink=byId('project-link');
projectLink.href=BASE.replace('/blob/','/tree/');
byId('version').textContent=DATA.commit.slice(0,7);
const pageIndex=new Map(STEPS.map((row,i)=>[row[1],i]));
const questionPart = hash => /^questions-[123]$/.test(hash) ? Number(hash.slice(-1)) : 0;
const tiers = {
  1:{label:'Основной',style:'essential'},
  2:{label:'Углублённый',style:'deep'},
  3:{label:'Дополнительный',style:'extra'}
};
const subsections = NOTEBOOK_SECTIONS.map(([number,title,steps])=>({number,title,steps,part:Number(number[0])}));
const subsectionByNumber = new Map(subsections.map(section=>[section.number,section]));
const subsectionByStep = new Map(subsections.flatMap(section=>section.steps.map(step=>[step,section])));
const projectQuestions=PARTS.flatMap(part=>DEFENSE_QUESTIONS[part.id].map(([step,prompt,answer],index)=>({
  id:'question-'+part.id+'-'+(index+1),step,prompt,answer,priority:index<6?1:index<12?2:3
})));
const lectureQuestions=LECTURE_QUESTIONS.map(([step,priority,lecture,pages,prompt,answer],index)=>({
  id:'lecture-question-'+(index+1),step,priority,lecture,pages,prompt,answer
}));
const allQuestions=[...projectQuestions,...lectureQuestions];
for(const section of subsections){
  section.questions=allQuestions.filter(q=>section.steps.includes(q.step)).sort((a,b)=>a.priority-b.priority)
    .map((question,index)=>({...question,rank:index+1}));
}
const questionsByStep=Object.fromEntries(STEPS.map(([,id])=>[id,subsectionByStep.get(id).questions.filter(q=>q.step===id)]));
const questionBank=Object.fromEntries(PARTS.map(part=>[part.id,subsections.filter(s=>s.part===part.id).flatMap(s=>s.questions)]));
function selectedSubsection(part){
  const suffix=location.hash.split('/')[1];
  const section=subsectionByNumber.get(suffix);
  return section?.part===part?section:null;
}
function questionRoute(section){
  return '#questions-'+section.part+'/'+section.number;
}
const questionPlural = new Intl.PluralRules('ru');
const questionCount = size => size+' '+({one:'вопрос',few:'вопроса',many:'вопросов',other:'вопроса'}[questionPlural.select(size)]);
const state = new Map();
let read=new Set();
try{read=new Set(JSON.parse(localStorage.getItem('olist-workbook-seen')||'[]').filter(id=>pageIndex.has(id)));}catch{}
function persist(){try{localStorage.setItem('olist-workbook-seen', JSON.stringify([...read]));}catch{}}
function stepNo(i) {return STEPS.slice(0,i+1).filter(row=>row[0]===STEPS[i][0]).length;}
function nav(route) {
  const pattern=byId('search').value.trim().toLocaleLowerCase('ru').replace(/ё/g,'е');
  const sections=PARTS.map(part=>{
    const candidates=STEPS.map((step,i)=>({step,i})).filter(({step})=>step[0]===part.id&&(!pattern||step.slice(2,6).join(' ').toLocaleLowerCase('ru').replace(/ё/g,'е').includes(pattern)));
    if(!candidates.length&&pattern)return '';
    const active=questionPart(route)===part.id||candidates.some(({step})=>step[1]===route);
    const open=pattern||active;
    const partSteps=STEPS.filter(step=>step[0]===part.id);
    const partRead=partSteps.filter(step=>read.has(step[1])).length;
    const currentSection=selectedSubsection(questionPart(route));
    const links=(candidates)=>candidates.map(({step,i})=>'<li><a href="#'+e(step[1])+'"'+(step[1]===route?' aria-current="page"':'')+'><span class="nav-num" aria-hidden="true">'+stepNo(i)+'</span>'+e(step[2])+(read.has(step[1])?'<span class="indicator" aria-label="Изучено">✓</span>':'')+'</a></li>').join('');
    const topicLinks=pattern?links(candidates):subsections.filter(s=>s.part===part.id).map(section=>{
      const selected=currentSection===section;
      const steps=candidates.filter(({step})=>section.steps.includes(step[1]));
      return '<li class="sidebar-subsection"><a class="subsection-link" href="'+e(questionRoute(section))+'"'+(selected?' aria-current="page"':'')+'>'
        +'<strong>'+e(section.number)+'</strong> '+e(section.title)+'</a><ol>'+links(steps)+'</ol></li>';
    }).join('');
    return '<details class="nav-group'+(active?' active-group':'')+'" '+(open?'open':'')+'><summary><span>'+part.id+'. '+e(part.title)+'</span><small>'+e(part.person)+' <span>'+partRead+'/'+partSteps.length+'</span></small></summary><ol>'
      +(!pattern?'<li><a class="defense-nav" href="#questions-'+part.id+'"'+(questionPart(route)===part.id&&!currentSection?' aria-current="page"':'')+'>Вопросы по подразделам <span>'+questionBank[part.id].length+'</span></a></li>':'')
      +topicLinks+'</ol></details>';
  }).join('');
  byId('progress').textContent=read.size+' / '+STEPS.length;
  byId('progress-meter').max=STEPS.length;
  byId('progress-meter').value=read.size;
  byId('navigation').innerHTML='<a class="home-link" href="#home"'+(route==='home'?' aria-current="page"':'')+'>Карта курса</a>'+sections+(pattern&&!sections?note('Шаги не найдены'):'');
}
function sourceCard(step) {
  const [,,,,,,cell,section,file]=step;
  const [filename,start,end]=file||['solution.ipynb',null,null];
  const sourceUrl=BASE+filename+(start?'#L'+start+(end?'-L'+end:''):'');
  const cellLink=BASE+'solution.ipynb';
  const lines=file?DATA.files[filename].split('\n').slice(start-1,end):DATA.notebook[String(cell)].source.split('\n').slice(0,17);
  const position=file?'Строки '+start+'–'+end:'Ячейка '+(cell+1);
  return '<section class="source" id="lesson-source" tabindex="-1" aria-label="Где в проекте">'
    +'<div class="source-head"><div><h2>Где это в нашем проекте</h2><p>'+e(section)+'</p></div>'
    +'<div class="source-coords"><strong>'+e(filename)+'</strong><span>'+e(position)+'</span></div></div>'
    +'<div class="source-links"><a class="filelink" href="'+e(sourceUrl)+'">Открыть на GitHub <span aria-hidden="true">↗</span></a>'
    +(file?'<a class="filelink" href="'+e(cellLink)+'">Ноутбук, ячейка '+(cell+1)+' <span aria-hidden="true">↗</span></a>':'')+'</div>'
    +'<details><summary>Посмотреть выдержку из проекта</summary><div class="code-frame">'
    +'<div class="code-toolbar"><span>'+e(filename)+'</span><button class="button outline code-copy" type="button" data-copy-code>Копировать</button></div>'
    +'<pre><code>'+e(lines.join('\n'))+'</code></pre></div><p class="copy-status" role="status"></p></details></section>';
}
function landing() {
  const values=[
    ['Лес · январь',DATA.vals.RF.recall,'validation'],
    ['Лес · тест',DATA.test.RF.recall,'forest'],
    ['Правило · тест',DATA.test['Правило'].recall,'rule']
  ];
  const focus=STEPS.find(s=>s[0]===2)[1];
  const chart=values.map(([label,value,tone])=>'<div class="hero-metric '+tone+'"><span>'+e(label)+'</span>'
    +'<div class="hero-track" aria-hidden="true"><i style="width:'+value/40*100+'%"></i></div>'
    +'<strong>'+e(pct(value))+'</strong></div>').join('');
  return '<div class="landing"><section class="hero"><div class="hero-copy"><p class="crumb">Учебный проект ВШБ НИУ ВШЭ</p>'
    +'<h1 id="content-heading" tabindex="-1">Какие заказы стоит проверить?</h1>'
    +'<p>Практикум по прогнозу задержек доставки Olist. От разбиения данных до выбора модели и расчёта эффекта.</p>'
    +'<div class="button-row"><a class="button primary-home" href="#'+focus+'">Начать с части Владислава <span aria-hidden="true">→</span></a>'
    +'<a class="button hero-secondary" href="#modules" data-jump>Все части</a></div></div>'
    +'<figure class="hero-figure"><figcaption>Recall при дневном лимите 10%</figcaption>'+chart
    +'<div class="hero-ruler" aria-hidden="true"><span>0%</span><span>20%</span><span>40%</span></div>'
    +'<p>На тесте правило выявило 259 задержек, лес — 238 при 2 087 проверках.</p></figure></section>'
    +'<section id="modules" tabindex="-1" class="modules"><div class="section-title"><h2>Учебный маршрут</h2><p>'+STEPS.length+' шага</p></div>'
    +'<div class="home-grid">'+PARTS.map(part=>{const count=STEPS.filter(s=>s[0]===part.id).length;return '<a class="home-card part-'+part.id+'" href="#'+STEPS.find(s=>s[0]===part.id)[1]+'">'
      +'<div class="module-top"><span class="module-number">'+String(part.id).padStart(2,'0')+'</span><span>'+e(part.person)+' · '+count+' шагов'+'</span></div>'
      +'<h3>'+e(part.title)+'</h3><p>'+e(part.summary)+'</p><strong>Перейти <span aria-hidden="true">↗</span></strong></a>';}).join('')+'</div></section>'
    +defenseLinks()
    +'<p class="landing-source">Основано на сохранённом <a href="'+e(BASE+'solution.ipynb')+'">итоговом прогоне</a>. '
    +'<a href="'+e(BASE+'PROJECT.md')+'">Описание проекта</a></p></div>';
}
function defenseLinks() {
  return '<section class="defense-entry" aria-labelledby="defense-entry-title"><div><h2 id="defense-entry-title">Вопросы к защите</h2>'
    +'<p>По подразделам ноутбука. Вопросы о проекте и теория из лекций курса.</p></div><div class="defense-shortcuts">'
    +PARTS.map(part=>'<a class="defense-shortcut part-'+part.id+'" href="#questions-'+part.id+'"><strong>'+e(part.person)+'</strong><span>'+questionCount(questionBank[part.id].length)+'</span></a>').join('')
    +'</div></section>';
}
function lectureRef(q) {
  const label=(q.lecture.includes('-')?'Лекции ':'Лекция ')+q.lecture.split('-').map(Number).join('–');
  const file=encodeURIComponent(DATA.lectureFiles[q.lecture]);
  const pages=q.pages.join(', ');
  const remote='https://github.com/astsaryov-beep/ml_ai_course_gsb_hse/blob/'+DATA.commit+'/lectures/'+file;
  return '<div class="lecture-reference"><a href="'+e(remote)+'">'+e(label)+', стр. '+e(pages)+' в PDF ↗</a></div>';
}
function questionMarkdown(question,showStep=false) {
  const step=STEPS[pageIndex.get(question.step)];
  const section=subsectionByStep.get(question.step);
  const tier=tiers[question.priority];
  const card='<details class="defense-item '+tier.style+'" id="'+e(question.id)+'">'
    +'<summary><span class="question-rank" aria-label="Место по важности в подразделе '+question.rank+'">'+String(question.rank).padStart(2,'0')+'</span>'
    +'<span class="question-prompt">'+e(question.prompt)+(question.lecture?'<span class="lecture-marker">Из лекции</span>':'')+'</span>'
    +'<span class="priority-pill">'+e(tier.label)+'</span><span class="question-chevron" aria-hidden="true"></span></summary>'
    +'<div class="question-body"><strong>Ориентир для ответа</strong><p>'+e(question.answer)+'</p>'
    +(question.lecture?lectureRef(question):'')+'</div></details>';
  if(!showStep)return card;
  return '<div class="defense-index-item">'+card+'<a class="question-source" href="#'+e(question.step)+'/'+e(question.id)+'">Подраздел '+e(section.number)+' · '+e(step[2])+' <span aria-hidden="true">→</span></a></div>';
}
function questionsInStep(step) {
  const section=subsectionByStep.get(step[1]);
  const questions=questionsByStep[step[1]];
  return '<section class="defense-panel" id="lesson-questions" tabindex="-1" aria-labelledby="step-defense-title">'
    +'<div class="defense-title"><h2 id="step-defense-title">Вопросы к защите · '+section.number+'</h2>'
    +'<a href="'+e(questionRoute(section))+'">Все вопросы подраздела '+section.number+' →</a></div>'
    +'<div class="defense-list">'+questions.map(question=>questionMarkdown(question)).join('')+'</div></section>';
}
function showQuestions(partId) {
  const part=AUTHORS[partId];
  const current=selectedSubsection(partId);
  const available=subsections.filter(s=>s.part===partId);
  const visible=current?[current]:available;
  const count=visible.reduce((sum,section)=>sum+section.questions.length,0);
  const entries=visible.map(section=>{
    const all=section.questions.length;
    return '<section class="defense-section" data-subsection="'+section.number+'" aria-labelledby="subsection-'+section.number+'">'
      +'<header><h2 id="subsection-'+section.number+'">'+e(section.number+'. '+section.title)+'</h2>'
      +'<span>'+questionCount(all)+'</span></header><div class="defense-list">'
      +section.questions.map(q=>questionMarkdown(q,true)).join('')+'</div></section>';
  }).join('');
  return '<article class="stack defense-page"><header class="page-title"><p class="crumb">Часть '+part.id+' · '+e(part.person)+'<span>'+questionCount(count)+'</span></p>'
    +'<h1 id="content-heading" tabindex="-1">'+(current?'Вопросы к подразделу '+current.number:'Вопросы по подразделам')+'</h1>'
    +'<p class="question">'+e(current?current.title:part.title)+'. Внутри подраздела первыми идут основные вопросы.</p></header>'
    +'<nav class="subsection-index" aria-label="Подразделы">'+available.map(section=>'<a href="'+e(questionRoute(section))+'"'+(current===section?' aria-current="page"':'')+'>'
      +'<strong>'+e(section.number)+'</strong> '+e(section.title)+'</a>').join('')+'</nav>'
    +entries+'<a class="button outline defense-home" href="'+(current?'#questions-'+part.id:'#home')+'">← '+(current?'Все подразделы части':'К карте курса')+'</a></article>';
}
function navigationLinks(index,step) {
  const previous=index?STEPS[index-1]:null;
  const next=STEPS[index+1];
  return '<div class="pagenav">'
    +(previous?'<a class="button outline page-link" href="#'+previous[1]+'"><span>← Предыдущий шаг</span><strong>'+e(previous[2])+'</strong></a>':'<a class="button outline page-link" href="#home">← К карте курса</a>')
    +'<button id="seen-btn" class="button outline" type="button" aria-pressed="'+(read.has(step[1])?'true':'false')+'">'+(read.has(step[1])?'✓ Изучено':'Отметить изученным')+'</button>'
    +(next?'<a class="button page-link" href="#'+next[1]+'"><span>Следующий шаг →</span><strong>'+e(next[2])+'</strong></a>':'<a class="button page-link" href="#home">К карте курса →</a>')+'</div>';
}
function showLesson(index) {
  const step=STEPS[index];
  const [part,id,title,question,theory,applied,,,,mode,answer]=step;
  const p=AUTHORS[part];
  const count=STEPS.filter(s=>s[0]===part).length;
  const section=subsectionByStep.get(id);
  return '<article class="stack"><header class="page-title"><p class="crumb">Часть '+part+' · '+e(p.person)+' <span>Шаг '+stepNo(index)+' из '+count+'</span></p>'
    +'<p class="subsection-trail"><a href="'+e(questionRoute(section))+'">'+e(section.number+'. '+section.title)+'</a></p>'
    +'<h1 id="content-heading" tabindex="-1">'+e(title)+'</h1><p class="question">'+e(question)+'</p><nav class="step-index" aria-label="На этом шаге"><a href="#lesson-theory" data-jump>Теория</a><a href="#lab" data-jump>Тренажёр</a><a href="#lesson-source" data-jump>Где в проекте</a><a href="#lesson-questions" data-jump>Вопросы</a></nav></header>'
    +'<section class="card theory" id="lesson-theory" tabindex="-1"><div class="theory-main"><h2>Теория</h2><p>'+e(theory)+'</p></div><div class="app"><h3>На данных Olist</h3><p>'+e(applied)+'</p></div></section>'
    +'<section class="lab" id="lab" tabindex="-1" aria-label="Тренажёр"></section>'+sourceCard(step)
    +'<details class="takeaway"><summary><strong>Коротко о шаге</strong></summary><p>'+e(answer)+'</p></details>'+questionsInStep(step)+navigationLinks(index,step)+'</article>';
}
function fieldHtml(field,value) {
  const id='param-'+field.id;
  const label='<label for="'+id+'">'+e(field.label)+'</label>';
  let input;
  if(field.type==='select') {
    input='<select id="'+id+'" name="'+field.id+'">'+field.options.map(([key,title])=>'<option value="'+e(key)+'"'+(value===key?' selected':'')+'>'+e(title)+'</option>').join('')+'</select>';
  } else {
    input='<input id="'+id+'" name="'+field.id+'" type="'+field.type+'" value="'+e(value)+'"'
      +(field.type==='number'?' min="'+field.min+'" max="'+field.max+'" step="'+field.step+'" inputmode="decimal"':'')+'>';
  }
  const eligible=field.type==='number'&&['budget','q','w'].includes(field.id);
  if(eligible) {
    input='<div class="slider-pair">'+input+'<input type="range" min="'+field.min+'" max="'+field.max+'" step="'+field.step+'" value="'+e(value)+'" data-range="'+field.id+'" aria-label="'+e(field.label)+' · ползунок"></div>';
  }
  return '<div class="field">'+label+input+'</div>';
}
function drawLogit(canvas) {
  if(!canvas)return;
  const samples=JSON.parse(canvas.dataset.curve);
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const width=canvas.width,height=canvas.height,pad=30;
  const px=i=>pad+i*(width-2*pad)/(samples.length-1);
  const py=y=>height-pad-(height-2*pad)*y/100;
  const accent=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  ctx.clearRect(0,0,width,height);
  ctx.strokeStyle='#c2cec1';ctx.fillStyle='#426055';ctx.font='12px sans-serif';
  for(const line of [0,25,50,75,100]){
    ctx.beginPath();ctx.moveTo(pad,py(line));ctx.lineTo(width-pad,py(line));ctx.stroke();
    ctx.fillText(String(line),3,py(line)+4);
  }
  ctx.fillText('−5',pad,height-9);ctx.fillText('0',width/2,height-9);ctx.fillText('+5',width-pad-12,height-9);
  ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.beginPath();
  samples.forEach((value,i)=>i?ctx.lineTo(px(i),py(value)):ctx.moveTo(px(i),py(value)));
  ctx.stroke();
  const at=Math.round((Number(canvas.dataset.x)+5)*6);
  ctx.fillStyle=accent;ctx.beginPath();ctx.arc(px(at),py(samples[at]),5,0,Math.PI*2);ctx.fill();
}
function mountLab(step) {
  const id=step[1], spec=labs[step[9]], parent=byId('lab');
  if(!spec){parent.hidden=true;return;}
  const defaults=Object.fromEntries(spec.fields.map(f=>[f.id,f.value]));
  const params={...(state.get(id)||defaults)};
  const controls=spec.fields.length?'<form class="controls" id="params">'+spec.fields.map(field=>fieldHtml(field,params[field.id])).join('')+'</form>':'';
  parent.innerHTML='<div class="lab-top"><div><span class="lab-type">'+e(spec.type)+'</span><h2>'+e(spec.title)+'</h2></div>'
    +(spec.fields.length?'<button id="reset-lab" class="button outline reset" type="button">Сбросить параметры</button>':'')
    +'</div><p class="lab-desc">'+e(spec.desc)+'</p><div class="lab-workbench'+(spec.fields.length>=3?' split':'')+'">'+controls+'<div id="lab-result" aria-live="polite"></div></div>';
  function update() {
    const result=byId('lab-result');
    result.innerHTML=spec.render(params);
    drawLogit(result.querySelector('canvas'));
    updateOverflow();
  }
  if(spec.fields.length) {
    const form=byId('params');
    form.addEventListener('submit',ev=>ev.preventDefault());
    form.addEventListener('input',ev=>{
      const id=ev.target.dataset.range||ev.target.name;
      const field=spec.fields.find(f=>f.id===id);
      if(!field)return;
      const str=ev.target.value;
      if(field.type!=='text'&&!str)return;
      const value=field.type==='number'?Number(str):str;
      if(field.type==='number'&&(!Number.isFinite(value)||value<field.min||value>field.max)){
        byId('lab-result').innerHTML='<p class="error">'+e(field.label)+'. Введи значение от '+n(field.min,field.min%1?2:0)+' до '+n(field.max,field.max%1?2:0)+'.</p>';
        return;
      }
      if(ev.target.dataset.range) {
        form.elements.namedItem(field.id).value=String(value);
      } else {
        const range=form.querySelector('input[data-range="'+field.id+'"]');
        if(range)range.value=String(value);
      }
      params[field.id]=value;
      state.set(id,{...params});
      update();
    });
    byId('reset-lab').addEventListener('click',()=>{
      state.delete(id);
      mountLab(step);
      const button=byId('reset-lab');
      if(button)button.focus({preventScroll:true});
    });
  }
  update();
}
function route() {
  const [hash]=location.hash.slice(1).split('/');
  return pageIndex.has(hash)||questionPart(hash)?hash:'home';
}
function render(focus=false) {
  const id=route();
  const index=pageIndex.get(id);
  const step=STEPS[index];
  const part=questionPart(id);
  document.documentElement.dataset.part=step?step[0]:part;
  const topic=selectedSubsection(part);
  document.title=step?step[2]+' · Практикум Olist':part?'Вопросы · '+(topic?topic.number+' '+topic.title:AUTHORS[part].title):'Olist · Практикум по проекту';
  nav(id);
  byId('main').innerHTML=step?showLesson(index):part?showQuestions(part):landing();
  if(step) {
    mountLab(step);
    byId('seen-btn').addEventListener('click',()=>{
      if(read.has(id))read.delete(id);else read.add(id);
      persist();
      nav(id);
      byId('seen-btn').textContent=read.has(id)?'✓ Изучено':'Отметить изученным';
      byId('seen-btn').setAttribute('aria-pressed',String(read.has(id)));
    });
  }
  updateOverflow();
  const questionId=location.hash.split('/')[1];
  const target=step&&questionId?document.getElementById(questionId):null;
  if(target?.classList.contains('defense-item')){
    target.scrollIntoView({block:'start'});
    target.querySelector('summary').focus({preventScroll:true});
  } else if(focus){
    window.scrollTo(0,0);
    byId('content-heading').focus({preventScroll:true});
  }
}
function mobile(open) {
  byId('sidebar').classList.toggle('opened',open);
  byId('mobile-nav').setAttribute('aria-expanded',String(open));
  byId('mobile-nav').textContent=open?'Свернуть содержание':'Показать содержание';
}
byId('mobile-nav').addEventListener('click',()=>mobile(!byId('sidebar').classList.contains('opened')));
byId('search').addEventListener('input',()=>nav(route()));
byId('navigation').addEventListener('click',event=>{if(event.target.closest('a'))mobile(false);});
document.querySelector('.skip').addEventListener('click',event=>{event.preventDefault();byId('content-heading').focus();});

byId('main').addEventListener('click',event=>{

  const copy=event.target.closest('button[data-copy-code]');
  if(copy) {
    const source=copy.closest('.source');
    const code=source.querySelector('code').textContent;
    async function copySnippet() {
      const status=source.querySelector('.copy-status');
      try {
        if(!navigator.clipboard)throw new Error('clipboard unavailable');
        await navigator.clipboard.writeText(code);
        status.textContent='Фрагмент скопирован.';
      } catch {
        const range=document.createRange();
        range.selectNodeContents(source.querySelector('code'));
        const selection=window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent='Фрагмент выделен. Нажми Ctrl+C или ⌘C.';
      }
    }
    void copySnippet();
    return;
  }
  const link=event.target.closest('a[data-jump]');
  if(!link)return;
  const target=document.getElementById(link.getAttribute('href').slice(1));
  if(!target)return;
  event.preventDefault();
  target.focus({preventScroll:true});
  target.scrollIntoView({block:'start'});
});

document.addEventListener('keydown',event=>{
  const tag=event.target?.tagName;
  if(event.key==='/'&&!event.altKey&&!event.ctrlKey&&!event.metaKey&&!['INPUT','SELECT','TEXTAREA'].includes(tag)&&!event.target?.isContentEditable){
    event.preventDefault();
    mobile(true);
    byId('search').focus();
  } else if(event.key==='Escape'&&document.activeElement===byId('search')){
    byId('search').value='';
    nav(route());
    byId('search').blur();
    mobile(false);
  }
});
function updateOverflow() {
  const regions=byId('main').querySelectorAll('.tabular');
  for(const table of regions)table.classList.toggle('has-overflow',table.scrollWidth>table.clientWidth+2);
}
window.addEventListener('resize',updateOverflow);
window.addEventListener('hashchange',()=>{byId('search').value='';render(true);});
render();
