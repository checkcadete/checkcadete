import {
  evaluateEligibility,
  isOverrideActive,
  type EligibilityInput,
  type EligibilitySettings,
} from './eligibility';

const settings: EligibilitySettings = {
  campusId: 68,
  requiredProjectSlugs: ['libft', 'ft_printf', 'get_next_line', 'born2beroot'],
  maxPace: 22,
  minEvaluations: 4,
  evaluationWindowDays: 30,
  checkMilestoneDeadline: true,
};

const now = new Date('2026-10-12T10:00:00+01:00');

const eligibleCadet = (
  overrides: Partial<EligibilityInput> = {},
): EligibilityInput => ({
  user: { role: 'STUDENT', campusId: 68, manuallyBlocked: false },
  pace: {
    pace: 22,
    milestoneDeadline: new Date('2026-12-01T00:00:00Z'),
    paceSuspended: false,
    isFrozen: false,
    blackholed: false,
    closed: false,
  },
  intra: {
    validatedProjectSlugs: [
      'libft',
      'ft_printf',
      'get_next_line',
      'born2beroot',
      'push_swap',
    ],
    evaluationsCount: 4,
  },
  sanctions: [],
  override: null,
  ...overrides,
});

const failed = (input: EligibilityInput) =>
  evaluateEligibility(input, settings, now)
    .criteria.filter((c) => !c.passed)
    .map((c) => c.id);

describe('evaluateEligibility (Art. 3.º)', () => {
  it('cadete que cumpre tudo é elegível', () => {
    const result = evaluateEligibility(eligibleCadet(), settings, now);
    expect(result.eligible).toBe(true);
    expect(result.criteria).toHaveLength(8);
  });

  it('a) só cadetes do campus de Luanda', () => {
    expect(
      failed(
        eligibleCadet({
          user: { role: 'STAFF', campusId: 68, manuallyBlocked: false },
        }),
      ),
    ).toContain('a_cadet');
    expect(
      failed(
        eligibleCadet({
          user: { role: 'STUDENT', campusId: 1, manuallyBlocked: false },
        }),
      ),
    ).toContain('a_cadet');
  });

  it('b) exige todos os projectos das órbitas e indica os que faltam', () => {
    const input = eligibleCadet({
      intra: { validatedProjectSlugs: ['libft'], evaluationsCount: 10 },
    });
    const orbit = evaluateEligibility(input, settings, now).criteria.find(
      (c) => c.id === 'b_orbit',
    )!;
    expect(orbit.passed).toBe(false);
    expect(orbit.detail).toContain('ft_printf, get_next_line, born2beroot');
  });

  it('b) sem projectos configurados, ninguém passa (o staff tem de configurar)', () => {
    expect(
      evaluateEligibility(
        eligibleCadet(),
        { ...settings, requiredProjectSlugs: [] },
        now,
      ).eligible,
    ).toBe(false);
  });

  it('c) pace 22 cumpre, 24 não, sem dados não', () => {
    expect(failed(eligibleCadet())).not.toContain('c_pace');
    expect(
      failed(eligibleCadet({ pace: { ...eligibleCadet().pace!, pace: 24 } })),
    ).toContain('c_pace');
    expect(failed(eligibleCadet({ pace: null }))).toContain('c_pace');
  });

  it('d) "acima de 3" avaliações: 3 não chega, 4 chega', () => {
    expect(
      failed(
        eligibleCadet({
          intra: { ...eligibleCadet().intra!, evaluationsCount: 3 },
        }),
      ),
    ).toContain('d_evaluations');
    expect(
      failed(
        eligibleCadet({
          intra: { ...eligibleCadet().intra!, evaluationsCount: 4 },
        }),
      ),
    ).not.toContain('d_evaluations');
  });

  it('Intra indisponível: os critérios b) e d) falham (nunca passam por defeito)', () => {
    expect(failed(eligibleCadet({ intra: null }))).toEqual(
      expect.arrayContaining(['b_orbit', 'd_evaluations']),
    );
  });

  it('e) uma medida grave no histórico impede, mesmo terminada; revogada não', () => {
    const serious = {
      type: 'WARNING' as const,
      severity: 'SERIOUS' as const,
      startsAt: new Date('2026-01-01'),
      endsAt: new Date('2026-02-01'),
      revokedAt: null,
    };
    expect(failed(eligibleCadet({ sanctions: [serious] }))).toContain(
      'e_disciplinary_history',
    );
    expect(
      failed(
        eligibleCadet({ sanctions: [{ ...serious, revokedAt: new Date() }] }),
      ),
    ).not.toContain('e_disciplinary_history');
  });

  it('f) situação académica: blackhole, suspensão por pace e prazo da milestone ultrapassado', () => {
    const pace = eligibleCadet().pace!;
    expect(
      failed(eligibleCadet({ pace: { ...pace, blackholed: true } })),
    ).toContain('f_academic');
    expect(
      failed(eligibleCadet({ pace: { ...pace, closed: true } })),
    ).toContain('f_academic');
    expect(
      failed(eligibleCadet({ pace: { ...pace, paceSuspended: true } })),
    ).toContain('f_academic');
    expect(
      failed(
        eligibleCadet({
          pace: {
            ...pace,
            milestoneDeadline: new Date('2026-10-10T00:00:00Z'),
          },
        }),
      ),
    ).toContain('f_academic');
    expect(
      evaluateEligibility(
        eligibleCadet({
          pace: {
            ...pace,
            milestoneDeadline: new Date('2026-10-10T00:00:00Z'),
          },
        }),
        { ...settings, checkMilestoneDeadline: false },
        now,
      ).eligible,
    ).toBe(true);
  });

  it('f) em freeze não pode usar, mesmo com pace dentro do limite', () => {
    const result = evaluateEligibility(
      eligibleCadet({ pace: { ...eligibleCadet().pace!, isFrozen: true } }),
      settings,
      now,
    );
    const academic = result.criteria.find((c) => c.id === 'f_academic')!;
    expect(result.eligible).toBe(false);
    expect(academic.detail).toContain('freeze');
  });

  it('f) suspensão por pace impede, com o motivo', () => {
    const result = evaluateEligibility(
      eligibleCadet({
        pace: { ...eligibleCadet().pace!, paceSuspended: true },
      }),
      settings,
      now,
    );
    expect(result.eligible).toBe(false);
    expect(
      result.criteria.find((c) => c.id === 'f_academic')!.detail,
    ).toContain('incumprimento do pace');
  });

  it('g) bloqueio manual na CheckCadete', () => {
    expect(
      failed(
        eligibleCadet({
          user: { role: 'STUDENT', campusId: 68, manuallyBlocked: true },
        }),
      ),
    ).toContain('g_conduct');
  });

  it('h) suspensão em vigor impede; terminada não', () => {
    const suspension = {
      type: 'ACCESS_SUSPENSION' as const,
      severity: 'MINOR' as const,
      startsAt: new Date('2026-10-01'),
      endsAt: new Date('2026-10-20'),
      revokedAt: null,
    };
    expect(failed(eligibleCadet({ sanctions: [suspension] }))).toContain(
      'h_active_sanction',
    );
    expect(
      failed(
        eligibleCadet({
          sanctions: [{ ...suspension, endsAt: new Date('2026-10-05') }],
        }),
      ),
    ).not.toContain('h_active_sanction');
  });

  it('excepção ALLOW dispensa critérios académicos, mas não uma suspensão em vigor', () => {
    const allow = {
      mode: 'ALLOW' as const,
      reason: 'Análise individual',
      expiresAt: null,
    };
    expect(
      evaluateEligibility(
        eligibleCadet({ pace: null, override: allow }),
        settings,
        now,
      ).eligible,
    ).toBe(true);

    const suspended = eligibleCadet({
      override: allow,
      sanctions: [
        {
          type: 'ACCESS_SUSPENSION',
          severity: 'MINOR',
          startsAt: new Date('2026-10-01'),
          endsAt: null,
          revokedAt: null,
        },
      ],
    });
    expect(evaluateEligibility(suspended, settings, now).eligible).toBe(false);
  });

  it('excepção ALLOW não dispensa freeze, suspensão por pace, blackhole nem histórico grave', () => {
    const allow = {
      mode: 'ALLOW' as const,
      reason: 'Análise individual',
      expiresAt: null,
    };
    const pace = eligibleCadet().pace!;
    const cases: [string, EligibilityInput][] = [
      [
        'freeze',
        eligibleCadet({ override: allow, pace: { ...pace, isFrozen: true } }),
      ],
      [
        'pace',
        eligibleCadet({
          override: allow,
          pace: { ...pace, paceSuspended: true },
        }),
      ],
      [
        'blackhole',
        eligibleCadet({ override: allow, pace: { ...pace, blackholed: true } }),
      ],
      [
        'grave',
        eligibleCadet({
          override: allow,
          sanctions: [
            {
              type: 'WARNING',
              severity: 'SERIOUS',
              startsAt: new Date('2026-01-01'),
              endsAt: null,
              revokedAt: null,
            },
          ],
        }),
      ],
    ];

    for (const [name, input] of cases) {
      const result = evaluateEligibility(input, settings, now);
      expect({
        name,
        eligible: result.eligible,
        blocked: !!result.blockedBy,
      }).toEqual({ name, eligible: false, blocked: true });
    }
  });

  it('excepção ALLOW dispensa o prazo da milestone e a Intra indisponível (sem impedimento)', () => {
    const allow = {
      mode: 'ALLOW' as const,
      reason: 'Análise individual',
      expiresAt: null,
    };
    const input = eligibleCadet({
      override: allow,
      intra: null,
      pace: {
        ...eligibleCadet().pace!,
        milestoneDeadline: new Date('2026-10-01T00:00:00Z'),
      },
    });
    const result = evaluateEligibility(input, settings, now);
    expect(result.eligible).toBe(true);
    expect(result.blockedBy).toBeNull();
  });

  it('blockedBy indica o impedimento (usado para cancelar reservas automaticamente)', () => {
    const pace = eligibleCadet().pace!;
    expect(
      evaluateEligibility(eligibleCadet(), settings, now).blockedBy,
    ).toBeNull();
    expect(
      evaluateEligibility(
        eligibleCadet({ pace: { ...pace, isFrozen: true } }),
        settings,
        now,
      ).blockedBy,
    ).toContain('freeze');
    expect(
      evaluateEligibility(
        eligibleCadet({
          user: { role: 'STUDENT', campusId: 68, manuallyBlocked: true },
        }),
        settings,
        now,
      ).blockedBy,
    ).toContain('bloqueada');
    expect(
      evaluateEligibility(
        eligibleCadet({
          override: { mode: 'DENY', reason: 'Atraso', expiresAt: null },
        }),
        settings,
        now,
      ).blockedBy,
    ).toBe('Acesso restringido pelo staff: Atraso');
    // Critérios de avaliação (ex.: poucas avaliações) não são impedimento: não cancelam reservas
    expect(
      evaluateEligibility(
        eligibleCadet({
          intra: { ...eligibleCadet().intra!, evaluationsCount: 0 },
        }),
        settings,
        now,
      ).blockedBy,
    ).toBeNull();
  });

  it('excepção DENY impede; expirada deixa de contar', () => {
    const deny = {
      mode: 'DENY' as const,
      reason: 'Atraso significativo',
      expiresAt: null,
    };
    expect(
      evaluateEligibility(eligibleCadet({ override: deny }), settings, now)
        .eligible,
    ).toBe(false);
    expect(
      evaluateEligibility(
        eligibleCadet({
          override: { ...deny, expiresAt: new Date('2026-10-01') },
        }),
        settings,
        now,
      ).eligible,
    ).toBe(true);
  });
});

describe('isOverrideActive', () => {
  it('sem data de fim está sempre activa', () => {
    expect(isOverrideActive({ expiresAt: null }, now)).toBe(true);
  });

  it('activa até à data de fim (exclusive)', () => {
    expect(
      isOverrideActive(
        { expiresAt: new Date('2026-10-12T10:00:01+01:00') },
        now,
      ),
    ).toBe(true);
    expect(isOverrideActive({ expiresAt: now }, now)).toBe(false);
    expect(
      isOverrideActive(
        { expiresAt: new Date('2026-10-01T00:00:00+01:00') },
        now,
      ),
    ).toBe(false);
  });
});
