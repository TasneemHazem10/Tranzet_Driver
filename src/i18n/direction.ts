import { getLanguage } from './translate';

export type Direction = {
  isRTL: boolean;
  /** Row direction used by RTL layouts (row-reverse in Arabic, row in English). */
  rowReverse: 'row' | 'row-reverse';
  row: 'row' | 'row-reverse';
  textAlign: 'right' | 'left';
  chevronBack: 'chevron-back' | 'chevron-forward';
  chevronForward: 'chevron-back' | 'chevron-forward';
  /** Trailing/leading flex alignment helpers. */
  flexEnd: 'flex-start' | 'flex-end';
  flexStart: 'flex-start' | 'flex-end';
};

export function directionFor(isRTL: boolean): Direction {
  return {
    isRTL,
    rowReverse: isRTL ? 'row-reverse' : 'row',
    row: isRTL ? 'row' : 'row-reverse',
    textAlign: isRTL ? 'right' : 'left',
    chevronBack: isRTL ? 'chevron-back' : 'chevron-forward',
    chevronForward: isRTL ? 'chevron-forward' : 'chevron-back',
    flexEnd: isRTL ? 'flex-start' : 'flex-end',
    flexStart: isRTL ? 'flex-end' : 'flex-start',
  };
}

export function currentDirection(): Direction {
  return directionFor(getLanguage() === 'ar');
}

/** Direction-aware Ionicons chevron names for back / forward navigation. */
export function chevBack(): 'chevron-back' | 'chevron-forward' {
  return currentDirection().chevronBack;
}

export function chevForward(): 'chevron-back' | 'chevron-forward' {
  return currentDirection().chevronForward;
}
