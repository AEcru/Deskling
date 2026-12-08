import { getActiveLocale } from "./i18n";
import translations from "./notificationLocales.json";
const en = {
  tab: "Notifications",
  hint: "Reminders in one place. Expand a section to configure it.",
  custom: "Custom reminders",
  work: "Workday & focus",
  pregnancy: "Pregnancy & daily care",
  title: "Title",
  content: "Message",
  date: "Start date",
  time: "Time",
  repeat: "Repeat",
  once: "Once",
  daily: "Every day",
  weekly: "Every week",
  monthly: "Every month",
  yearly: "Every year",
  save: "Save reminder",
  cancel: "Cancel",
  edit: "Edit",
  remove: "Delete",
  confirm: "Delete this reminder?",
  yes: "Delete",
  enabled: "Enabled",
  empty: "No custom reminders yet.",
  error:
    "Could not save. Check inputs or retry; another window may have changed this reminder.",
  saved: "Saved",
  loading: "Loading reminders…",
  next: "Next",
  expired: "No future occurrence",
  done: "Done",
  retry: "Retry",
  help: "Uses local time. Weekly repeats on the start weekday; monthly/yearly repeat on its day. Missing dates (such as February 30 or February 29 in non-leap years) are skipped. While the app is running, reminders use the companion information box. On wake, only today’s pending occurrence is shown. Enable the side information box in Interaction.",
  shown: "Last shown",
  collapse: "Other reminder controls",
};
type Key = keyof typeof en;
const zh: Record<Key, string> = {
  tab: "通知",
  hint: "所有提醒集中配置，展开需要的板块即可。",
  custom: "自定义通知",
  work: "下班与专注提醒",
  pregnancy: "孕妈与日常照顾",
  title: "通知标题",
  content: "通知内容",
  date: "开始日期",
  time: "通知时间",
  repeat: "重复规则",
  once: "仅一次",
  daily: "每天",
  weekly: "每周",
  monthly: "每月",
  yearly: "每年",
  save: "保存通知",
  cancel: "取消",
  edit: "修改",
  remove: "删除",
  confirm: "确定删除这条通知？",
  yes: "确认删除",
  enabled: "开启通知",
  empty: "还没有自定义通知。",
  error: "保存失败，请检查填写内容后重试；其他窗口可能已修改这条通知。",
  saved: "已保存",
  loading: "正在读取通知…",
  next: "下次提醒",
  expired: "没有后续提醒",
  done: "知道了",
  retry: "重试",
  help: "使用本机时间。每周按开始日期的星期重复，每月、每年按对应日重复；不存在的日期会跳过（如2月30日、非闰年的2月29日）。应用运行时在人物旁信息框显示，休眠恢复只补当天待提醒，不堆积历史。请在互动页开启侧边信息竖栏。",
  shown: "上次展示",
  collapse: "其他提醒控制",
};
export function nc(key: Key): string {
  const locale = getActiveLocale();
  if (locale === "zh-CN") return zh[key];
  return (
    (translations as Record<string, Record<Key, string>>)[locale]?.[key] ??
    en[key]
  );
}
