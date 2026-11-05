import { EvaluationLock } from './pace-evaluation-lock';

const busy = () => new Error('ocupado');

describe('EvaluationLock', () => {
  it('executa a tarefa e devolve o resultado', async () => {
    const lock = new EvaluationLock();

    await expect(
      lock.runExclusive(() => Promise.resolve(42), busy),
    ).resolves.toBe(42);
    expect(lock.isHeld).toBe(false);
  });

  it('fica ocupado enquanto a tarefa corre', async () => {
    const lock = new EvaluationLock();
    let release!: () => void;
    const pending = lock.runExclusive(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
      busy,
    );

    expect(lock.isHeld).toBe(true);

    release();
    await pending;
    expect(lock.isHeld).toBe(false);
  });

  it('recusa uma segunda execução sem a iniciar (nada é alterado)', async () => {
    const lock = new EvaluationLock();
    let release!: () => void;
    const first = lock.runExclusive(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
      busy,
    );
    const second = jest.fn(() => Promise.resolve('alterado'));

    await expect(lock.runExclusive(second, busy)).rejects.toThrow('ocupado');
    expect(second).not.toHaveBeenCalled();

    release();
    await first;
  });

  it('liberta o trinco quando a tarefa falha', async () => {
    const lock = new EvaluationLock();

    await expect(
      lock.runExclusive(() => Promise.reject(new Error('falhou')), busy),
    ).rejects.toThrow('falhou');
    expect(lock.isHeld).toBe(false);

    await expect(
      lock.runExclusive(() => Promise.resolve('ok'), busy),
    ).resolves.toBe('ok');
  });
});
