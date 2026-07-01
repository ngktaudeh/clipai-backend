const levels = { debug: 0, info: 1, warn: 2, error: 3 };
const currentLevel = levels[process.env.LOG_LEVEL] ?? levels.info;

const colorize = {
  debug: '\x1b[36m', // cyan
  info: '\x1b[32m',  // green
  warn: '\x1b[33m',  // yellow
  error: '\x1b[31m', // red
  reset: '\x1b[0m',
};

function formatMessage(level, message, data) {
  const ts = new Date().toISOString().slice(11, 23);
  const prefix = `${colorize[level]}[${level.toUpperCase()}]${colorize.reset} ${ts}`;
  const line = data ? `${prefix} ${message} ${JSON.stringify(data)}` : `${prefix} ${message}`;
  return line;
}

export const logger = {
  debug: (msg, data) => {
    if (currentLevel <= levels.debug) console.log(formatMessage('debug', msg, data));
  },
  info: (msg, data) => {
    if (currentLevel <= levels.info) console.log(formatMessage('info', msg, data));
  },
  warn: (msg, data) => {
    if (currentLevel <= levels.warn) console.warn(formatMessage('warn', msg, data));
  },
  error: (msg, data) => {
    if (currentLevel <= levels.error) console.error(formatMessage('error', msg, data));
  },
};
