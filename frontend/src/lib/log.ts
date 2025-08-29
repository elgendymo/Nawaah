interface LogContext {
  traceId: string;
  userId?: string;
  meta?: Record<string, unknown>;
}

function format(level: string, msg: string, ctx: LogContext) {
  return JSON.stringify({ level, msg, ...ctx });
}

export const log = {
  info(msg: string, ctx: LogContext) {
    console.log(format('info', msg, ctx));
  },
  warn(msg: string, ctx: LogContext) {
    console.warn(format('warn', msg, ctx));
  },
  error(msg: string, ctx: LogContext) {
    console.error(format('error', msg, ctx));
  },
};
