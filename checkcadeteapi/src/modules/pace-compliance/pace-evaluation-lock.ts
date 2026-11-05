// Trinco em memória que garante que só há uma avaliação global do pace (ou alteração de regra
// seguida de avaliação) de cada vez neste processo.
//
// A verificação e a aquisição acontecem no mesmo tick (sem await pelo meio), por isso são
// atómicas no event loop do Node. Não protege contra várias instâncias da API em simultâneo.
export class EvaluationLock {
  private held = false;

  get isHeld(): boolean {
    return this.held;
  }

  // Executa task em exclusivo. Se o trinco estiver ocupado, lança o erro de onBusy SEM executar
  // task: quem chama tem a garantia de que nada foi alterado. O trinco é sempre libertado no fim,
  // mesmo que task falhe.
  async runExclusive<T>(
    task: () => Promise<T>,
    onBusy: () => Error,
  ): Promise<T> {
    if (this.held) {
      throw onBusy();
    }

    this.held = true;

    try {
      return await task();
    } finally {
      this.held = false;
    }
  }
}
