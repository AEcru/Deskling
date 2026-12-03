import { t } from './i18n';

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
