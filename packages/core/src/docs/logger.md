# Input Actions Logger System

The input-actions package includes a configurable logging system that allows you to control what gets logged and where.

## Quick Start

```typescript
import { configureLogging, LogLevel, enableDebugLogging, disableLogging } from '@input-actions/core';

// Enable debug logging for development
enableDebugLogging();

// Disable all logging for production
disableLogging();
```

## Log Levels

The logger supports four log levels (in order of severity):

- `DEBUG` (0) - Detailed debugging information
- `INFO` (1) - General informational messages
- `WARN` (2) - Warning messages
- `ERROR` (3) - Error messages
- `NONE` (4) - No logging

## Global Configuration

### Development Mode
```typescript
import { setDevelopmentLogging } from '@input-actions/core';

// Shows all logs with colors and timestamps
setDevelopmentLogging();
```

### Production Mode
```typescript
import { setProductionLogging } from '@input-actions/core';

// Only shows errors, no colors or timestamps
setProductionLogging();
```

### Custom Configuration
```typescript
import { configureLogging, LogLevel } from '@input-actions/core';

configureLogging({
  level: LogLevel.INFO,
  prefix: '[MyApp]',
  enableTimestamp: true,
  colorize: false,
  customHandler: (level, message, ...args) => {
    // Send to your custom logging service
    myLoggingService.log(level, message, args);
  }
});
```

## Component-Specific Logging

```typescript
import { createComponentLogger } from '@input-actions/core';

function MyComponent() {
  const logger = createComponentLogger('MyComponent');

  logger.debug('Component mounted');
  logger.info('User action performed');
  logger.warn('Potential issue detected');
  logger.error('Something went wrong');
}
```

## Environment-Based Configuration

```typescript
// In your app initialization
import { configureLogging, LogLevel } from '@input-actions/core';

if (process.env.NODE_ENV === 'development') {
  configureLogging({
    level: LogLevel.DEBUG,
    enableTimestamp: true,
    colorize: true
  });
} else if (process.env.NODE_ENV === 'production') {
  configureLogging({
    level: LogLevel.ERROR,
    enableTimestamp: false,
    colorize: false
  });
} else if (process.env.NODE_ENV === 'test') {
  configureLogging({
    level: LogLevel.NONE // Disable logging during tests
  });
}
```

## Custom Log Handlers

You can redirect logs to your preferred logging service:

```typescript
import { configureLogging, LogLevel } from '@input-actions/core';

// Send to analytics service
configureLogging({
  customHandler: (level, message, ...args) => {
    if (level >= LogLevel.ERROR) {
      // Send errors to error tracking service
      errorTracker.captureException(new Error(message), { extra: args });
    }

    if (level >= LogLevel.WARN) {
      // Send warnings and errors to analytics
      analytics.track('input_actions_log', {
        level: LogLevel[level],
        message,
        data: args
      });
    }

    // Still log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(`[${LogLevel[level]}] ${message}`, ...args);
    }
  }
});
```

## Debugging Store Issues

To debug the SimpleStore binding issue you encountered:

```typescript
import { enableVerboseLogging } from '@input-actions/core';

// Enable maximum logging detail
enableVerboseLogging();

// This will show:
// - Store creation and initialization
// - All action dispatches
// - State changes before/after
// - Listener notifications
// - Error stack traces
```

## Performance Considerations

- Logging has minimal performance impact when disabled
- Debug and info logs are automatically stripped in production builds when using proper bundlers
- Consider using `LogLevel.WARN` or higher in production
- Custom handlers should be async-safe to avoid blocking the main thread

## Log Output Examples

With default configuration, you'll see logs like:

```
[2025-01-15T10:30:45.123Z] [input-actions:SimpleStore] [DEBUG] Constructor called with initial state: {...}
[2025-01-15T10:30:45.124Z] [input-actions:SimpleStore] [DEBUG] State initialized successfully: {...}
[2025-01-15T10:30:45.125Z] [input-actions:SimpleStore] [DEBUG] Dispatching action: ["action/save", ["user", "name"], "John"]
[2025-01-15T10:30:45.126Z] [input-actions:SimpleStore] [DEBUG] Saving value at path [user, name]: John
[2025-01-15T10:30:45.127Z] [input-actions:SimpleStore] [DEBUG] State changed from: {...} to: {...}
```

## Troubleshooting Common Issues

### No Logs Appearing
```typescript
import { configureLogging, LogLevel } from '@input-actions/core';

// Check current log level
console.log('Current log level:', Logger.getGlobalConfig().level);

// Temporarily enable all logs
configureLogging({ level: LogLevel.DEBUG });
```

### Too Many Logs
```typescript
import { configureLogging, LogLevel } from '@input-actions/core';

// Only show warnings and errors
configureLogging({ level: LogLevel.WARN });
```

### Logs in Wrong Format
```typescript
import { configureLogging } from '@input-actions/core';

// Customize the format
configureLogging({
  prefix: '[YourApp]',
  enableTimestamp: false,
  colorize: false
});
```
