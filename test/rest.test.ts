import { describe, expect, it } from 'vitest';
import { formatRestDigits, restFromDigits } from '../src/shared/model';

describe('typed rest time', () => {
  it('reads the last two digits as seconds', () => {
    expect(restFromDigits('45')).toBe(45);
    expect(restFromDigits('130')).toBe(90);
    expect(restFromDigits('1030')).toBe(630);
  });
  it('rolls seconds over 59 into minutes', () => {
    expect(restFromDigits('261')).toBe(181); // 2:61 -> 3:01
    expect(restFromDigits('90')).toBe(90); // 90 seconds -> 1:30
  });
  it('shows a colon from the third digit', () => {
    expect(formatRestDigits('4')).toBe('4');
    expect(formatRestDigits('45')).toBe('45');
    expect(formatRestDigits('130')).toBe('1:30');
  });
});
