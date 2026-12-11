import type { PregnancyItem } from './pregnancyTypes';

// Conditional lifestyle support, not diagnosis or medication advice. Sources: docs/pregnancy-comfort-tips.md.
const rows: [string, string, string, string, string, string, number][] = [
  ['S085','food','胃口不佳时少量试试','如果今天容易恶心，可试着少量多次吃自己能接受的清淡食物，不必勉强吃完。','Small portions if queasy','If you feel queasy, try small amounts of bland food you tolerate. Do not force a full meal.',20],
  ['S086','body','给气味敏感留点空间','若某些食物或气味让你想吐，暂时避开；方便时去空气流通的地方歇一歇。','Step away from triggers','If a food or smell triggers nausea, avoid it where possible and rest somewhere well ventilated.',20],
  ['S087','food','食物温度按耐受选择','热食的气味让你难受时，可选择温度更容易接受、卫生安全的食物，仍注意熟食与保存要求。','Choose a tolerable temperature','If hot-food smells worsen nausea, try safely prepared food at a temperature you tolerate. Keep food-safety precautions.',20],
  ['S088','water','不舒服时小口慢喝','有恶心感时，可试着少量多次喝水，不必一次喝很多；如有医生限制饮水，按医嘱安排。','Sip gently','If nauseated, try small, frequent sips rather than a large drink. Follow any clinician-advised fluid limits.',40],
  ['S089','body','疲惫时给自己留个停顿','今天容易累的话，可以安排短暂休息，把任务拆小一些，不必一直硬撑。','Make room for rest','If you feel tired today, take a short rest and break work into smaller steps rather than pushing through.',40],
  ['S090','body','反酸时坐得舒服些','如果饭后容易反酸，吃东西时及刚吃完可保持上身直立，避免马上躺下。','Stay upright after eating','If you get reflux, sit upright while eating and just afterwards rather than lying down immediately.',40],
  ['S091','food','留意自己的反酸诱因','若发现某些油腻或辛辣食物让反酸更明显，可按耐受调整，不用勉强自己。','Notice reflux triggers','If rich or spicy food worsens reflux for you, adjust to what feels manageable.',40],
  ['S092','body','排便不顺时慢慢调整','若有便秘，可按耐受选择全谷、果蔬等高纤维食物，合理饮水；持续不舒服时向医护咨询。','Support comfortable digestion','For constipation, consider tolerated wholegrains, fruit and vegetables, and appropriate fluids. Ask your care team if discomfort persists.',40],
  ['S093','body','起身时先坐稳','如果起身容易发晕，动作放慢，先坐稳再站起；站着不舒服时先坐下休息，持续或明显不适请就医。','Take time standing up','If you feel faint on standing, move slowly and sit down if unwell. Seek care for persistent or significant symptoms.',40],
  ['S094','work','换个舒适姿势','久坐觉得不舒服时，可在身体允许、没有医生限制的前提下，换个姿势或短暂活动。','Change position comfortably','If sitting feels uncomfortable, change position or move briefly if comfortable and not restricted by your clinician.',40],
  ['S095','safety','孕吐影响生活时及时求助','如果呕吐持续影响吃喝或工作，联系医生或助产士；喝不进水、明显虚弱或呕血等情况请及时就医，不要只等桌宠提醒。','Ask for help when needed','If vomiting affects eating, drinking or work, contact your care team. Seek prompt care for inability to keep fluids down, marked weakness or blood in vomit.',40],
  ['S096','mood','需要支持可以说出来','不舒服或情绪低落时，可以向信任的人说明需要；若持续影响日常生活，也可以向医护寻求支持。','You can ask for support','Tell someone you trust when you need support. If low mood keeps affecting daily life, talk to your care team.',40],
];
export const pregnancyComfortTips: PregnancyItem[] = rows.map(([id,group,title,text,enTitle,enText,weekEnd])=>({id,group,title,text,enTitle,enText,weekStart:3,weekEnd,frequency:'daily',slots:['TS03','TS04','TS05','TS07','TS08','TS09','TS10'],priority:2}));
const ids=new Set(pregnancyComfortTips.map(tip=>tip.id));
export const isPregnancyComfortTip=(id:string):boolean=>ids.has(id);
