import { blocks, spans } from './text';

describe('formato de texto', () => {
  it('separa negritas', () => {
    expect(spans('Uno **dos** tres')).toEqual([
      { text: 'Uno ', bold: false },
      { text: 'dos', bold: true },
      { text: ' tres', bold: false },
    ]);
  });

  it('arma párrafos y listas aunque no haya línea en blanco entre ellos', () => {
    expect(blocks('Intro:\n- uno\n- **dos**\n\nCierre\nsigue')).toEqual([
      { kind: 'p', spans: [{ text: 'Intro:', bold: false }] },
      { kind: 'ul', items: [[{ text: 'uno', bold: false }], [{ text: 'dos', bold: true }]] },
      { kind: 'p', spans: [{ text: 'Cierre sigue', bold: false }] },
    ]);
  });

  it('deja asteriscos sueltos como texto', () => {
    expect(spans('5 * 3 = 15')).toEqual([{ text: '5 * 3 = 15', bold: false }]);
  });
});
