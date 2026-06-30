export type TsplLabelInput = {
  title: string;
  subtitle: string;
  qrValue: string;
  footer: string;
};

export function buildTsplLabel(input: TsplLabelInput): string {
  const title = escapeTsplText(input.title).slice(0, 28);
  const subtitle = escapeTsplText(input.subtitle).slice(0, 30);
  const qrValue = escapeTsplText(input.qrValue).slice(0, 700);
  const footer = escapeTsplText(input.footer).slice(0, 32);

  return [
    'SIZE 60 mm,30 mm',
    'GAP 2 mm,0 mm',
    'DENSITY 8',
    'SPEED 3',
    'DIRECTION 1',
    'CLS',
    'BOX 12,12,468,228,2',
    `TEXT 28,32,"3",0,1,1,"${title}"`,
    `TEXT 28,78,"2",0,1,1,"${subtitle}"`,
    `QRCODE 316,34,L,4,A,0,"${qrValue}"`,
    `TEXT 28,186,"1",0,1,1,"${footer}"`,
    'PRINT 1',
    '',
  ].join('\r\n');
}

export function escapeTsplText(value: string): string {
  return String(value || '').replace(/"/g, "'").replace(/[\r\n\t]+/g, ' ').trim();
}
