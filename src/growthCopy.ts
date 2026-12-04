import { getActiveLocale, t, type ShippedLocale } from './i18n';

// Older dev sessions could persist a default translation key as a label.
// Restrict compatibility to known app defaults; custom labels remain untouched.
export function growthCountdownLabel(label: string): string {
  switch (label) {
    case '':
    case 'growth.workday': return t('growth.workday');
    case 'growth.focusName': return t('growth.focusName');
    default: return label;
  }
}

interface DailyCopy { enabled: string; hint: string; save: string; cancelFocus: string }
const dailyCopy: Record<ShippedLocale, DailyCopy> = {
  'zh-CN': { enabled: '每天提醒', hint: '自动保存时间和开关，第二天继续提醒。', save: '保存设置', cancelFocus: '取消专注' },
  'zh-TW': { enabled: '每天提醒', hint: '自動儲存時間和開關，隔天繼續提醒。', save: '儲存設定', cancelFocus: '取消專注' },
  'en-US': { enabled: 'Remind me daily', hint: 'Your time and switch are saved for every day.', save: 'Save settings', cancelFocus: 'Cancel focus' },
  'ja-JP': { enabled: '毎日通知', hint: '時刻とオン・オフを保存し、翌日も通知します。', save: '設定を保存', cancelFocus: '集中を解除' },
  'ko-KR': { enabled: '매일 알림', hint: '시간과 켜짐 상태를 저장하여 다음 날도 알려 줍니다.', save: '설정 저장', cancelFocus: '집중 취소' },
  'es-ES': { enabled: 'Recordar cada día', hint: 'La hora y la activación se guardan para cada día.', save: 'Guardar', cancelFocus: 'Cancelar enfoque' },
  'pt-BR': { enabled: 'Lembrar diariamente', hint: 'O horário e a ativação ficam salvos para cada dia.', save: 'Salvar', cancelFocus: 'Cancelar foco' },
  'ru-RU': { enabled: 'Напоминать ежедневно', hint: 'Время и включение сохраняются на каждый день.', save: 'Сохранить', cancelFocus: 'Отменить фокус' },
  'de-DE': { enabled: 'Täglich erinnern', hint: 'Uhrzeit und Schalter bleiben für jeden Tag gespeichert.', save: 'Speichern', cancelFocus: 'Fokus beenden' },
};
export function dailyReminderCopy(): DailyCopy { return dailyCopy[getActiveLocale()]; }
