import { nullableText, sanctionInForceWhere } from './playstation.utils';

describe('nullableText', () => {
  it('undefined mantém o valor (não altera)', () => {
    expect(nullableText(undefined)).toBeUndefined();
  });

  it('null ou só espaços limpa o valor', () => {
    expect(nullableText(null)).toBeNull();
    expect(nullableText('')).toBeNull();
    expect(nullableText('   ')).toBeNull();
  });

  it('texto é aparado', () => {
    expect(nullableText('  Desporto ')).toBe('Desporto');
  });
});

describe('sanctionInForceWhere', () => {
  const now = new Date('2026-10-12T10:00:00+01:00');

  it('inForce=true filtra as medidas em vigor', () => {
    expect(sanctionInForceWhere(true, now)).toEqual({
      revokedAt: null,
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gt: now } }],
    });
  });

  it('inForce=false é o complemento: revogadas, por começar ou terminadas', () => {
    expect(sanctionInForceWhere(false, now)).toEqual({
      OR: [
        { revokedAt: { not: null } },
        { startsAt: { gt: now } },
        { endsAt: { lte: now } },
      ],
    });
  });
});
