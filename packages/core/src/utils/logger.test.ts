import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureLogging, createComponentLogger, Logger, LogLevel } from './logger.js';

const defaults = { ...Logger.getGlobalConfig() };

describe('configureLogging', () => {
  afterEach(() => {
    Logger.setGlobalConfig(defaults);
    vi.restoreAllMocks();
  });

  it('reaches loggers created before it was called', () => {
    // Core creates its loggers at import, before any app code runs.
    const early = createComponentLogger('early');
    const seen: string[] = [];
    configureLogging({
      level: LogLevel.DEBUG,
      customHandler: (_level, message) => seen.push(message),
    });
    early.debug('now visible');
    expect(seen).toEqual(['now visible']);
  });

  it('silences existing loggers with LogLevel.NONE', () => {
    const early = createComponentLogger('early');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    configureLogging({ level: LogLevel.NONE });
    early.warn('hidden');
    expect(warn).not.toHaveBeenCalled();
  });

  it('keeps a logger’s own prefix and level over the global ones', () => {
    const seen: string[] = [];
    configureLogging({ customHandler: (_l, m) => seen.push(m) });
    const loud = new Logger({ level: LogLevel.DEBUG, prefix: '[mine]' });
    loud.debug('own level wins');
    expect(seen).toEqual(['own level wins']);
  });
});
