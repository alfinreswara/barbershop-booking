/**
 * Structured logging utilities
 */

interface LogContext {
  [key: string]: unknown;
}

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private isDev = process.env.NODE_ENV === 'development';

  private formatMessage(
    level: LogLevel,
    message: string,
    context?: LogContext
  ): string {
    const timestamp = new Date().toISOString();
    const contextStr = context ? ` ${JSON.stringify(context)}` : '';
    return `[${timestamp}] [${level.toUpperCase()}] ${message}${contextStr}`;
  }

  debug(message: string, context?: LogContext) {
    if (this.isDev) {
      console.debug(this.formatMessage('debug', message, context));
    }
  }

  info(message: string, context?: LogContext) {
    console.log(this.formatMessage('info', message, context));
  }

  warn(message: string, context?: LogContext) {
    console.warn(this.formatMessage('warn', message, context));
  }

  error(message: string, error?: Error | unknown, context?: LogContext) {
    const errorContext = {
      ...context,
      ...(error instanceof Error && {
        error_name: error.name,
        error_message: error.message,
        error_stack: this.isDev ? error.stack : undefined,
      }),
    };
    console.error(this.formatMessage('error', message, errorContext));
  }
}

export const logger = new Logger();

// Helper functions for common logging patterns
export const logBooking = {
  created: (bookingId: string, context?: LogContext) => {
    logger.info('Booking created', { booking_id: bookingId, ...context });
  },
  statusChanged: (
    bookingId: string,
    oldStatus: string,
    newStatus: string,
    context?: LogContext
  ) => {
    logger.info('Booking status changed', {
      booking_id: bookingId,
      old_status: oldStatus,
      new_status: newStatus,
      ...context,
    });
  },
  error: (bookingId: string, error: unknown, context?: LogContext) => {
    logger.error('Booking error', error, {
      booking_id: bookingId,
      ...context,
    });
  },
};

export const logNotification = {
  sent: (type: string, channel: string, recipientId: string) => {
    logger.info('Notification sent', {
      notification_type: type,
      channel,
      recipient_id: recipientId,
    });
  },
  failed: (
    type: string,
    channel: string,
    recipientId: string,
    error: unknown
  ) => {
    logger.error(
      'Notification failed',
      error,
      {
        notification_type: type,
        channel,
        recipient_id: recipientId,
      }
    );
  },
};
