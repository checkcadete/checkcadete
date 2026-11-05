import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { buildStudentQrData, parseStudentQrData } from './student-qr.util';
import { decodeStudentQr, encodeStudentQr } from './student-qr.codec';

const config = new ConfigService({
  crypto: { qrCodeKey: 'chave-qr-1234567' },
});
const otherConfig = new ConfigService({
  crypto: { qrCodeKey: 'outra-qr-7654321' },
});

const student = {
  intraId: 174034,
  login: 'ateca',
  displayName: 'António Teca',
  cursusId: 21,
};

describe('buildStudentQrData', () => {
  it('gera o formato cc42user<id>#<login>#<nome>#<cursus>#<campus>#', () => {
    expect(buildStudentQrData(student)).toBe(
      'cc42user174034#ateca#António Teca#21#68#',
    );
  });

  it('retira o separador "#" do login e do nome', () => {
    const data = buildStudentQrData({
      ...student,
      displayName: 'Ana #1 Silva',
      login: 'a#na',
    });

    expect(data).toBe('cc42user174034#ana#Ana 1 Silva#21#68#');
    expect(parseStudentQrData(data)).toEqual({
      intraId: 174034,
      login: 'ana',
      displayName: 'Ana 1 Silva',
      cursusId: 21,
      campusId: 68,
    });
  });
});

describe('parseStudentQrData', () => {
  it('aceita o QR antigo da aplicação móvel (foto no 6.º campo)', () => {
    expect(
      parseStudentQrData(
        'cc42user1#ateca#António#21#68#https://cdn.intra.42.fr/x.jpg',
      ),
    ).toEqual({
      intraId: 1,
      login: 'ateca',
      displayName: 'António',
      cursusId: 21,
      campusId: 68,
    });
  });

  it.each([
    ['prefixo errado', 'cc42event1#2'],
    ['campos a mais', 'cc42user1#a#b#c#21#68#'],
    ['id não numérico', 'cc42userabc#ateca#Nome#21#68#'],
    ['cursus em falta', 'cc42user1#ateca#Nome##68#'],
    ['login vazio', 'cc42user1##Nome#21#68#'],
  ])('rejeita %s', (_label, value) => {
    expect(parseStudentQrData(value)).toBeNull();
  });
});

describe('encodeStudentQr / decodeStudentQr', () => {
  it('decifra o que o backend cifrou', () => {
    const encrypted = encodeStudentQr(student, config)!;

    expect(encrypted).toMatch(/^[A-Za-z0-9+/=]+$/);
    expect(decodeStudentQr(encrypted, config)).toEqual({
      ...student,
      campusId: 68,
    });
  });

  it('rejeita um payload em claro (seria trivial de forjar)', () => {
    expect(() =>
      decodeStudentQr('cc42user174034#ateca#António Teca#21#68#', config),
    ).toThrow(BadRequestException);
  });

  it('rejeita um QR cifrado com outra chave', () => {
    const forged = encodeStudentQr(student, otherConfig)!;

    expect(() => decodeStudentQr(forged, config)).toThrow(BadRequestException);
  });

  it('rejeita texto vazio ou que não é Base64', () => {
    expect(() => decodeStudentQr('', config)).toThrow(BadRequestException);
    expect(() => decodeStudentQr('isto não é um QR', config)).toThrow(
      BadRequestException,
    );
  });
});
