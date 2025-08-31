interface LogContext {
  traceId: string;
  userId?: string;
  meta?: Record<string, unknown>;
  route?: string;
}

function format(level: string, msg: string, ctx: LogContext) {
  return JSON.stringify({ level, msg, ...ctx });
}

export const log = {
  info(msg: string, ctx: LogContext) {
  },
  warn(msg: string, ctx: LogContext) {
  },
  error(msg: string, ctx: LogContext) {
  },
};
