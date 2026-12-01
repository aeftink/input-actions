export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  NONE = 4
}

export interface LoggerConfig {
  level: LogLevel;
  prefix?: string;
  enableTimestamp?: boolean;
  enableStackTrace?: boolean;
  colorize?: boolean;
  customHandler?: (level: LogLevel, message: string, ...args: any[]) => void;
}

export class Logger {
  // Only what this logger sets itself (usually its prefix). Everything else
  // is read from the global config at log time: core creates its loggers at
  // import, so a copy taken then would ignore `configureLogging` afterwards.
  private overrides: Partial<LoggerConfig>;
  private static globalConfig: LoggerConfig = {
    level: LogLevel.WARN, // Default to only showing warnings and errors
    prefix: '[input-actions]',
    enableTimestamp: true,
    colorize: true
  };

  constructor(config?: Partial<LoggerConfig>) {
    this.overrides = { ...config };
  }

  private get config(): LoggerConfig {
    return { ...Logger.globalConfig, ...this.overrides };
  }

  static setGlobalConfig(config: Partial<LoggerConfig>): void {
    Logger.globalConfig = { ...Logger.globalConfig, ...config };
  }

  static getGlobalConfig(): LoggerConfig {
    return Logger.globalConfig;
  }

  debug(message: string, ...args: any[]): void {
    this.log(LogLevel.DEBUG, message, ...args);
  }

  info(message: string, ...args: any[]): void {
    this.log(LogLevel.INFO, message, ...args);
  }

  warn(message: string, ...args: any[]): void {
    this.log(LogLevel.WARN, message, ...args);
  }

  error(message: string, ...args: any[]): void {
    this.log(LogLevel.ERROR, message, ...args);
  }

  private log(level: LogLevel, message: string, ...args: any[]): void {
    // Checked without building the merged config: most calls are debug
    // messages at the default WARN level, on the dispatch path.
    if (level < (this.overrides.level ?? Logger.globalConfig.level)) {
      return;
    }
    const config = this.config;

    if (config.customHandler) {
      config.customHandler(level, message, ...args);
      return;
    }

    const timestamp = config.enableTimestamp ?
      `[${new Date().toISOString()}] ` : '';

    const prefix = config.prefix ? `${config.prefix} ` : '';

    const levelString = this.getLevelString(level);

    const fullMessage = `${timestamp}${prefix}${levelString}${message}`;

    switch (level) {
      case LogLevel.DEBUG:
        console.debug(fullMessage, ...args);
        break;
      case LogLevel.INFO:
        console.info(fullMessage, ...args);
        break;
      case LogLevel.WARN:
        console.warn(fullMessage, ...args);
        break;
      case LogLevel.ERROR:
        console.error(fullMessage, ...args);
        if (config.enableStackTrace) {
          console.trace();
        }
        break;
    }
  }

  private getLevelString(level: LogLevel): string {
    const colors = this.config.colorize;

    switch (level) {
      case LogLevel.DEBUG:
        return colors ? '\x1b[36m[DEBUG]\x1b[0m ' : '[DEBUG] ';
      case LogLevel.INFO:
        return colors ? '\x1b[32m[INFO]\x1b[0m ' : '[INFO] ';
      case LogLevel.WARN:
        return colors ? '\x1b[33m[WARN]\x1b[0m ' : '[WARN] ';
      case LogLevel.ERROR:
        return colors ? '\x1b[31m[ERROR]\x1b[0m ' : '[ERROR] ';
      default:
        return '';
    }
  }
}

// Global logger instance
export const logger = new Logger();

// Convenience functions for quick access
export const debug = (message: string, ...args: any[]) => logger.debug(message, ...args);
export const info = (message: string, ...args: any[]) => logger.info(message, ...args);
export const warn = (message: string, ...args: any[]) => logger.warn(message, ...args);
export const error = (message: string, ...args: any[]) => logger.error(message, ...args);

// Component-specific loggers
export const createComponentLogger = (componentName: string) => {
  return new Logger({
    prefix: `[input-actions:${componentName}]`
  });
};

// Store-specific loggers
export const createStoreLogger = (storeType: string) => {
  return new Logger({
    prefix: `[input-actions:${storeType}]`
  });
};

/**
 * Configure logging for every input-actions logger, including the ones
 * core creates internally. Merges into the current config.
 *
 * ```ts
 * configureLogging({ level: LogLevel.DEBUG });      // see the executor's flow
 * configureLogging({ level: LogLevel.NONE });       // silence the library
 * configureLogging({ customHandler: sendToSentry }); // route elsewhere
 * ```
 */
export const configureLogging = (config: Partial<LoggerConfig>): void => {
  Logger.setGlobalConfig(config);
};

// Configuration helpers. Each confirms through the logger, so the message
// appears only at a level that shows it.
export const enableDebugLogging = (): void => {
  Logger.setGlobalConfig({ level: LogLevel.DEBUG });
  logger.info('Debug logging enabled');
};

export const enableVerboseLogging = (): void => {
  Logger.setGlobalConfig({
    level: LogLevel.DEBUG,
    enableTimestamp: true,
    enableStackTrace: true
  });
  logger.info('Verbose logging enabled');
};

export const disableLogging = (): void => {
  Logger.setGlobalConfig({ level: LogLevel.NONE });
};

export const setProductionLogging = (): void => {
  Logger.setGlobalConfig({
    level: LogLevel.ERROR,
    enableTimestamp: false,
    colorize: false
  });
};

export const setDevelopmentLogging = (): void => {
  Logger.setGlobalConfig({
    level: LogLevel.DEBUG,
    enableTimestamp: true,
    colorize: true
  });
  logger.info('Development logging enabled');
};
