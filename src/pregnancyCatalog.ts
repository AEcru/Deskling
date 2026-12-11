import type { PregnancyItem } from "./pregnancyTypes";
import { pregnancyEnglish } from "./pregnancyCatalogEnglish";
import { RETIRED_MEAL_PREP_IDS } from "./pregnancyCareCatalog";
import { pregnancyComfortTips } from './pregnancyComfortTips';

// Curated lifestyle copy. Retired source IDs remain stable for saved preferences.
// prettier-ignore
const sourceCatalog: PregnancyItem[] = [
  {"id":"S001","group":"water","title":"喝点水","text":"方便时喝几口水，按自己的需要和医嘱安排。","enTitle":"A water break","enText":"Drink according to your needs and any clinician-advised limits.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS01","TS04","TS09","TS13"],"priority":1,"retired":false},
  {"id":"S002","group":"body","title":"有需要就去厕所","text":"有尿意时安排一下，别为了工作一直忍着。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS01","TS05","TS08"],"priority":1,"retired":false},
  {"id":"S003","group":"body","title":"起身慢一点","text":"起身时放慢动作，站稳后再走。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":14,"frequency":"slot","slots":["TS01"],"priority":1,"retired":false},
  {"id":"S004","group":"weight","title":"自愿记次体重","text":"如果你愿意，记录一次体重，方便产检时回顾。","enTitle":"Weekly weight record","enText":"Optionally record your weight and discuss trends with your clinician.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS01"],"priority":1,"retired":false},
  {"id":"S005","group":"mood","title":"今天也可求助","text":"状态一般时，可以让信任的人知道你需要照顾。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS01"],"priority":1,"retired":false},
  {"id":"S006","group":"food","title":"好好吃早餐","text":"按自己的食量和饮食安排，准备一份合适的早餐。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS02"],"priority":1,"retired":false},
  {"id":"S007","group":"food","title":"带上合适加餐","text":"出门前看看是否需要带一点自己能接受的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS02","TS04","TS09"],"priority":1,"retired":false},
  {"id":"S008","group":"food","title":"饮食多样一点","text":"在自己的饮食安排中选择合适的蛋、奶、豆或其他食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS02"],"priority":1,"retired":false},
  {"id":"S009","group":"food","title":"按耐受安排吃饭","text":"吃饭不舒服时可调整份量和节奏，持续吃不下请联系医护。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":7,"weekEnd":13,"frequency":"slot","slots":["TS02"],"priority":1,"retired":false},
  {"id":"S010","group":"food","title":"饮水有疑问就问","text":"孕吐影响饮水时，向医护确认适合自己的处理方式。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS02"],"priority":1,"retired":false},
  {"id":"S011","group":"food","title":"核对用药安排","text":"如有医生制定的用药计划，按既定安排执行，有疑问及时核对。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":13,"frequency":"weekly1","slots":["TS02"],"priority":1,"retired":false},
  {"id":"S012","group":"nutrition","title":"核对补充剂安排","text":"按医生和产品说明安排补充剂，不自行增加剂量。","enTitle":"Review supplements","enText":"Follow your clinician and product instructions. Do not increase doses yourself.","weekStart":3,"weekEnd":13,"frequency":"daily","slots":["TS02"],"priority":1,"retired":true},
  {"id":"S013","group":"body","title":"需要时搭把手","text":"觉得费力的东西，可以请别人帮忙拿一下。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS03"],"priority":1,"retired":false},
  {"id":"S014","group":"body","title":"通勤注意站稳","text":"走路和乘车时留意脚下，方便时选择稳妥的位置。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":13,"frequency":"weekly2","slots":["TS03"],"priority":1,"retired":false},
  {"id":"S015","group":"checkup","title":"出门前看一眼","text":"水杯、证件和自己需要的随身物品带好了吗？","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS03"],"priority":1,"retired":false},
  {"id":"S016","group":"water","title":"工作间隙喝口水","text":"忙完这一小段，给自己留一点喝水的时间。","enTitle":"A water break","enText":"Drink according to your needs and any clinician-advised limits.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS01","TS04","TS09"],"priority":1,"retired":false},
  {"id":"S017","group":"food","title":"选合适的加餐","text":"想吃坚果时，按自己的饮食安排选择熟悉且能接受的种类。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":12,"frequency":"slot","slots":["TS04"],"priority":1,"retired":false},
  {"id":"S018","group":"food","title":"换个能接受的吃法","text":"某种食物让你不舒服时，不必勉强，可以换一种合适的选择。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS04"],"priority":1,"retired":false},
  {"id":"S019","group":"food","title":"加一份水果","text":"按个人饮食安排，选择洗净、适合自己的水果。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS04"],"priority":1,"retired":false},
  {"id":"S020","group":"food","title":"看看加餐标签","text":"选择加餐时，留意配料、保存方式和自己的过敏史。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":7,"weekEnd":14,"frequency":"weekly2","slots":["TS04"],"priority":1,"retired":false},
  {"id":"S021","group":"food","title":"食物选择可多样","text":"合适的坚果、豆类、水果等，可以按个人情况轮换选择。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS04"],"priority":1,"retired":false},
  {"id":"S022","group":"body","title":"身体允许就动一动","text":"工作一阵后，身体允许且医生未限制时，轻松活动一下。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS05"],"priority":1,"retired":false},
  {"id":"S023","group":"body","title":"记下身体变化","text":"留意今天的浮肿或其他不适，需要时记录并联系医护。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":9,"weekEnd":40,"frequency":"weekly1","slots":["TS05"],"priority":1,"retired":false},
  {"id":"S024","group":"body","title":"让眼睛歇一会","text":"暂时看看远处，持续眼部不适时及时咨询专业人员。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":12,"weekEnd":40,"frequency":"weekly2","slots":["TS05"],"priority":1,"retired":false},
  {"id":"S025","group":"body","title":"留意咖啡因标签","text":"茶、咖啡和饮料的咖啡因含量不同，按个人安排核对。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS05"],"priority":1,"retired":false},
  {"id":"S026","group":"mood","title":"给情绪留点空间","text":"可以说说今天的感受，持续困扰时向专业人员寻求支持。","enTitle":"Check in with yourself","enText":"Notice how you feel and talk to someone you trust if you need support.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS05"],"priority":1,"retired":false},
  {"id":"S027","group":"food","title":"给午餐留点准备","text":"方便时提前想好午餐，按自己的食量和饮食安排准备。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS06","TS10"],"priority":1,"retired":false},
  {"id":"S028","group":"food","title":"按偏好选择食材","text":"根据自己的偏好、过敏史和饮食安排选择食材。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS06"],"priority":1,"retired":false},
  {"id":"S029","group":"food","title":"留意食品保存","text":"留意食物的保存方式和食用期限，按说明储存和充分加热。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS06","TS12"],"priority":1,"retired":false},
  {"id":"S030","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS06","TS11"],"priority":1,"retired":true},
  {"id":"S031","group":"water","title":"小口补水","text":"按自己的需要小口喝水，有饮水限制时按医生建议安排。","enTitle":"A water break","enText":"Drink according to your needs and any clinician-advised limits.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS06"],"priority":1,"retired":true},
  {"id":"S032","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS06"],"priority":1,"retired":true},
  {"id":"S033","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":12,"weekEnd":40,"frequency":"weekly1","slots":["TS06"],"priority":1,"retired":true},
  {"id":"S034","group":"body","title":"午后喝几口水","text":"方便时补充一点水，不必一次喝很多。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS07"],"priority":1,"retired":false},
  {"id":"S035","group":"body","title":"给自己一点休息","text":"条件允许时，找个舒服、安全的位置休息一会。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS07"],"priority":1,"retired":false},
  {"id":"S036","group":"body","title":"累了适当休息","text":"感觉累时可以放慢节奏，持续或明显不适时联系医护。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS07"],"priority":1,"retired":false},
  {"id":"S037","group":"body","title":"调整坐姿支撑","text":"看看椅背和靠垫是否舒服，按身体感受调整。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS07"],"priority":1,"retired":false},
  {"id":"S038","group":"body","title":"换个舒服姿势","text":"久坐后身体允许时变换姿势，避免一直保持同一姿势。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":9,"weekEnd":40,"frequency":"slot","slots":["TS05","TS08","TS12"],"priority":1,"retired":false},
  {"id":"S039","group":"body","title":"留意饮水耐受","text":"孕吐影响进食或饮水时，及时向医护寻求帮助。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":7,"weekEnd":14,"frequency":"weekly2","slots":["TS08"],"priority":1,"retired":false},
  {"id":"S040","group":"body","title":"温和清洁口腔","text":"按个人情况做好口腔清洁，持续出血或疼痛时咨询牙医。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":8,"weekEnd":40,"frequency":"weekly1","slots":["TS08"],"priority":1,"retired":false},
  {"id":"S041","group":"body","title":"关注身体变化","text":"出现异常分泌物、瘙痒或其他不适时，联系医护咨询。","enTitle":"Notice how you feel","enText":"If appropriate for you, relax or change position. Rest if you feel uncomfortable.","weekStart":9,"weekEnd":40,"frequency":"weekly1","slots":["TS08"],"priority":1,"retired":false},
  {"id":"S042","group":"work","title":"需要时向人求助","text":"可以向信任的人表达需要，是否说明孕期由你决定。","enTitle":"A comfortable posture","enText":"If appropriate for you, change position or take a short break; follow individual advice.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS03","TS08"],"priority":1,"retired":false},
  {"id":"S043","group":"sleep","title":"给疲惫留点余地","text":"状态不好时，看看哪些事情可以延后或请人帮忙。","enTitle":"Make time for rest","enText":"Rest when you feel tired and choose a position that feels comfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS08"],"priority":1,"retired":false},
  {"id":"S044","group":"food","title":"下午喝点水","text":"忙完这一段，按身体需要喝几口水。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS09"],"priority":1,"retired":false},
  {"id":"S045","group":"food","title":"换一种合适加餐","text":"在自己能接受的食物中换换搭配，不必追求固定清单。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":13,"weekEnd":40,"frequency":"weekly2","slots":["TS09"],"priority":1,"retired":false},
  {"id":"S046","group":"food","title":"加餐按个人安排","text":"想吃水果或坚果时，按个人饮食安排选择合适的份量。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":13,"weekEnd":40,"frequency":"weekly1","slots":["TS04","TS09"],"priority":1,"retired":false},
  {"id":"S047","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":13,"weekEnd":40,"frequency":"weekly1","slots":["TS09"],"priority":1,"retired":true},
  {"id":"S048","group":"nutrition","title":"核对营养安排","text":"如有已确认的营养补充计划，按既定安排执行，有疑问问医生或药师。","enTitle":"Review supplements","enText":"Follow your clinician and product instructions. Do not increase doses yourself.","weekStart":11,"weekEnd":40,"frequency":"daily","slots":["TS09","TS11"],"priority":1,"retired":false},
  {"id":"S049","group":"food","title":"看看饮料配料","text":"选择饮品时留意配料和自己的饮食安排。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS09"],"priority":1,"retired":false},
  {"id":"S050","group":"food","title":"提前想好明天吃什么","text":"有余力时想好明天的一餐，减少临时忙乱。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS10"],"priority":1,"retired":false},
  {"id":"S051","group":"checkup","title":"按需安排做饭","text":"需要提前做饭时，留意食材保存和电器使用说明。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS10"],"priority":1,"retired":false},
  {"id":"S052","group":"food","title":"收好明天的加餐","text":"按食物保存要求分装好，明天出门时容易找到。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS10"],"priority":1,"retired":false},
  {"id":"S053","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":5,"weekEnd":7,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S054","group":"checkup","title":"看看预约安排","text":"核对医生已经安排的预约，提前准备需要带的资料。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":8,"weekEnd":13,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S055","group":"food","title":"回家路上从容些","text":"给通勤留一点余量，走路和上下车时留意脚下。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS10"],"priority":1,"retired":false},
  {"id":"S056","group":"food","title":"按食量准备晚餐","text":"根据自己的饮食安排和当天食欲，准备合适的晚餐。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS11"],"priority":1,"retired":false},
  {"id":"S057","group":"food","title":"换个喜欢的搭配","text":"在个人饮食安排范围内，选择自己喜欢且能接受的食材。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS11"],"priority":1,"retired":false},
  {"id":"S058","group":"nutrition","title":"晚餐搭配合适些","text":"按个人情况搭配主食、蔬菜和合适的蛋白质食物。","enTitle":"Review supplements","enText":"Follow your clinician and product instructions. Do not increase doses yourself.","weekStart":11,"weekEnd":40,"frequency":"weekly2","slots":["TS11","TS12"],"priority":1,"retired":false},
  {"id":"S059","group":"food","title":"留意调味品标签","text":"按自己的饮食安排和医嘱选择调味方式。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":9,"weekEnd":40,"frequency":"weekly1","slots":["TS11"],"priority":1,"retired":false},
  {"id":"S060","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS06","TS11"],"priority":1,"retired":true},
  {"id":"S061","group":"food","title":"餐后照顾好自己","text":"餐后按身体感受休息或轻松活动，不必勉强。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS11"],"priority":1,"retired":false},
  {"id":"S062","group":"food","title":"有余力再备餐","text":"如果今天还有余力，可以为明天的一餐做一点准备。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"slot","slots":["TS12"],"priority":1,"retired":false},
  {"id":"S063","group":"skin","title":"洗澡注意舒适安全","text":"选择舒适水温，留意防滑和通风，感觉不适及时停止。","enTitle":"Gentle skin care","enText":"Use familiar, tolerated cleansing and moisturising products; ask about persistent discomfort.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS12"],"priority":1,"retired":false},
  {"id":"S064","group":"skin","title":"温和照顾皮肤","text":"选择自己耐受的日常清洁与保湿，持续不适时询问医生。","enTitle":"Gentle skin care","enText":"Use familiar, tolerated cleansing and moisturising products; ask about persistent discomfort.","weekStart":9,"weekEnd":40,"frequency":"weekly1","slots":["TS12","TS13"],"priority":1,"retired":true},
  {"id":"S065","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":12,"weekEnd":40,"frequency":"weekly1","slots":["TS12"],"priority":1,"retired":true},
  {"id":"S066","group":"sleep","title":"选择轻松活动","text":"医生未限制且身体允许时，选择熟悉、轻松的活动。","enTitle":"Make time for rest","enText":"Rest when you feel tired and choose a position that feels comfortable.","weekStart":13,"weekEnd":40,"frequency":"weekly2","slots":["TS12"],"priority":1,"retired":false},
  {"id":"S067","group":"food","title":"产品说明先看一眼","text":"调整护发或其他个人护理产品前，先核对说明，有疑问问专业人员。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":9,"weekEnd":40,"frequency":"weekly1","slots":["TS12"],"priority":1,"retired":false},
  {"id":"S068","group":"food","title":"自愿记下今天","text":"如果愿意，可以记录体重、睡眠或心情，方便自己回顾。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS12"],"priority":1,"retired":false},
  {"id":"S069","group":"sleep","title":"留一点休息时间","text":"觉得疲倦时适当休息，选择让自己舒服的姿势。","enTitle":"Make time for rest","enText":"Rest when you feel tired and choose a position that feels comfortable.","weekStart":3,"weekEnd":40,"frequency":"daily","slots":["TS13"],"priority":1,"retired":true},
  {"id":"S070","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":14,"weekEnd":40,"frequency":"weekly1","slots":["TS13"],"priority":1,"retired":true},
  {"id":"S071","group":"food","title":"调整睡眠支撑","text":"试着用合适的枕头支撑，让休息姿势更舒服。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":12,"weekEnd":40,"frequency":"weekly1","slots":["TS13"],"priority":1,"retired":false},
  {"id":"S072","group":"food","title":"穿着舒服一点","text":"看看衣物是否紧绷，按身体感受选择舒服的款式。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":7,"weekEnd":40,"frequency":"weekly1","slots":["TS13"],"priority":1,"retired":false},
  {"id":"S073","group":"sleep","title":"给睡前留点放松时间","text":"准备休息时，可以把手边事情放一放，按自己的节奏入睡。","enTitle":"Make time for rest","enText":"Rest when you feel tired and choose a position that feels comfortable.","weekStart":3,"weekEnd":40,"frequency":"weekly2","slots":["TS13"],"priority":1,"retired":false},
  {"id":"S074","group":"checkup","title":"核对明天的预约","text":"如果明天有预约，看看证件、时间和医院要求是否准备好了。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS13"],"priority":1,"retired":false},
  {"id":"S075","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":5,"weekEnd":7,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S076","group":"checkup","title":"看看预约安排","text":"核对医生已经安排的预约，提前准备需要带的资料。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":8,"weekEnd":13,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S077","group":"checkup","title":"看看预约安排","text":"核对医生已经安排的预约，提前准备需要带的资料。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":12,"weekEnd":12,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S078","group":"checkup","title":"看看预约安排","text":"核对医生已经安排的预约，提前准备需要带的资料。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":14,"weekEnd":19,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S079","group":"checkup","title":"看看预约安排","text":"核对医生已经安排的预约，提前准备需要带的资料。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":20,"weekEnd":23,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S080","group":"checkup","title":"看看预约安排","text":"核对医生已经安排的预约，提前准备需要带的资料。","enTitle":"Review appointments","enText":"Check appointments already arranged with your clinician and prepare your documents.","weekStart":24,"weekEnd":28,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S081","group":"food","title":"变化可以记下来","text":"身体有让你在意的变化时，记下来，方便向医护咨询。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":7,"weekEnd":40,"frequency":"weekly1","slots":["TS10"],"priority":1,"retired":false},
  {"id":"S082","group":"food","title":"照顾好这一餐","text":"按自己的胃口安排一餐或小食，选择新鲜、熟透的食物。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":4,"weekEnd":6,"frequency":"once","slots":["TS10"],"priority":1,"retired":true},
  {"id":"S083","group":"food","title":"不适时及时求助","text":"如有明显或持续不适，及时联系医护；情况紧急时直接就医。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":3,"weekEnd":40,"frequency":"weekly1","slots":["TS10"],"priority":1,"retired":false},
  {"id":"S084","group":"food","title":"按自己的节奏来","text":"孕期感受因人而异，不必和别人比较，需要时向医护寻求支持。","enTitle":"A meal break","enText":"Plan a meal or snack that suits your appetite, with fresh, thoroughly cooked food.","weekStart":8,"weekEnd":14,"frequency":"weekly1","slots":["TS10"],"priority":1,"retired":false},
];
export const pregnancyCatalog: PregnancyItem[] = [...pregnancyComfortTips, ...sourceCatalog.map((item) => {
  if (RETIRED_MEAL_PREP_IDS.includes(item.id))
    return {
      ...item,
      retired: true,
      title: "已停用的旧提示",
      text: "本条已停用，不再主动提示。",
      enTitle: "Inactive tip",
      enText: "This older tip is no longer shown.",
    };
  if (item.id === "S007")
    return {
      ...item,
      title: "加餐按需选择",
      text: "想吃加餐时，按自己的需要选择能接受的食物。",
      enTitle: "A snack that suits you",
      enText:
        "If you would like a snack, choose something that suits your needs and feels manageable.",
    };
  if (item.id === "S006")
    return {
      ...item,
      title: "早餐按需安排",
      text: "按自己的食量和饮食安排，选择合适的早餐。",
      enTitle: "Breakfast at your own pace",
      enText:
        "Choose a breakfast that suits your appetite and personal eating plan.",
    };
  if (item.id === "S056")
    return {
      ...item,
      title: "晚餐按食量安排",
      text: "按自己的饮食计划与今天的食量，选择合适的晚餐。",
      enTitle: "Dinner at your own pace",
      enText:
        "Choose dinner according to your eating plan and how hungry you feel.",
    };
  const translation = pregnancyEnglish[item.id];
  return translation
    ? {
        ...item,
        group: translation[0],
        enTitle: translation[1],
        enText: translation[2],
      }
    : item;
})];
