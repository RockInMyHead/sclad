export type TsplLabelInput = {
  title: string;
  subtitle: string;
  qrValue: string;
  footer: string;
};

export function buildTsplLabel(input: TsplLabelInput): string {
  const title = escapeTsplText(input.title).slice(0, 24);
  const subtitle = escapeTsplText(input.subtitle).slice(0, 26);
  const qrValue = escapeTsplText(input.qrValue).slice(0, 700);
  const footer = escapeTsplText(input.footer).slice(0, 28);

  return [
    'SIZE 60 mm,30 mm',
    'GAP 2 mm,0 mm',
    'DENSITY 8',
    'SPEED 3',
    'DIRECTION 1',
    'CLS',
    'BOX 6,6,474,234,2',
    `TEXT 10,60,"3",0,1,1,"${title}"`,
    `TEXT 10,100,"2",0,1,1,"${subtitle}"`,
    `QRCODE 316,16,M,2,A,0,"${qrValue}"`,
    `TEXT 10,190,"1",0,1,1,"${footer}"`,
    'PRINT 1',
    '',
  ].join('\r\n');
}

export function escapeTsplText(value: string): string {
  return String(value || '').replace(/"/g, "'").replace(/[\r\n\t]+/g, ' ').trim();
}
