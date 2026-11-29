import type { LineId, StationStatus } from '@/domain/schemas';

export const colors = {
  bg: '#F4F5F7',
  card: '#FFFFFF',
  text: '#121417',
  muted: '#59606B',
  border: '#D9DCE1',
  primary: '#0B4F9C',
  primaryText: '#FFFFFF',
  ok: '#1B7F3B',
  okBg: '#E5F4EA',
  warn: '#8A5A00',
  warnBg: '#FFF4D6',
  danger: '#A4262C',
  dangerBg: '#FBE9EA',
  neutralBg: '#ECEEF1',
} as const;

/** Display colours for the two corridors. These are UI colours, not data. */
export const lineColors: Record<LineId, string> = {
  orange: '#E0701B',
  blue: '#1C63C2',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = 10;
export const minTap = 48;

export function statusTone(status: StationStatus): { fg: string; bg: string; icon: 'checkmark-circle' | 'time-outline' | 'close-circle' | 'help-circle' } {
  switch (status) {
    case 'OPERATIONAL':
      return { fg: colors.ok, bg: colors.okBg, icon: 'checkmark-circle' };
    case 'TEMPORARILY_CLOSED':
      return { fg: colors.danger, bg: colors.dangerBg, icon: 'close-circle' };
    case 'UNKNOWN':
      return { fg: colors.muted, bg: colors.neutralBg, icon: 'help-circle' };
    default:
      return { fg: colors.warn, bg: colors.warnBg, icon: 'time-outline' };
  }
}
