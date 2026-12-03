import { listDiff, wordDiff } from './diff';

describe('wordDiff', () => {
  it('marca lo agregado y lo quitado', () => {
    expect(wordDiff('Mapa de zonas de escalada', 'Mapa de sectores de escalada')).toEqual([
      { text: 'Mapa de ', kind: 'same' },
      { text: 'zonas', kind: 'removed' },
      { text: 'sectores', kind: 'added' },
      { text: ' de escalada', kind: 'same' },
    ]);
  });

  it('no compara textos enormes', () => {
    const long = 'palabra '.repeat(2000);
    expect(wordDiff(long, long + 'más')).toBeNull();
  });
});

describe('listDiff', () => {
  it('separa elementos agregados y quitados', () => {
    expect(listDiff(['Django', 'Astro'], ['Django', 'Angular'])).toEqual({ added: ['Angular'], removed: ['Astro'] });
  });

  it('distingue una copia repetida de las que ya existían', () => {
    expect(listDiff(['Uno', 'Uno'], ['Uno'])).toEqual({ added: [], removed: ['Uno'] });
  });
});
