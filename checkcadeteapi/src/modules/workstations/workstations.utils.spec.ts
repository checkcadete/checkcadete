import { optionalText, parseHost } from './workstations.utils';

describe('parseHost', () => {
  it('lê cluster, fila e lugar de um host da 42 Luanda', () => {
    expect(parseHost('c2r5s7')).toEqual({ prefix: 'c2', row: 5, seat: 7 });
  });

  it('aceita números com vários dígitos e maiúsculas', () => {
    expect(parseHost('C12R10S11')).toEqual({
      prefix: 'c12',
      row: 10,
      seat: 11,
    });
  });

  it('devolve null para hosts noutro formato', () => {
    expect(parseHost('mac-staff-01')).toBeNull();
  });
});

describe('optionalText', () => {
  it('undefined não altera o campo', () => {
    expect(optionalText(undefined)).toBeUndefined();
  });

  it('null e texto vazio apagam o campo', () => {
    expect(optionalText(null)).toBeNull();
    expect(optionalText('')).toBeNull();
    expect(optionalText('   ')).toBeNull();
  });

  it('tira os espaços à volta', () => {
    expect(optionalText('  Posto da janela ')).toBe('Posto da janela');
  });
});
