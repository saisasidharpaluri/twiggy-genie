type LogLevel = "info" | "warn" | "error";

function writeLog(
  level: LogLevel,
  event: string,
  data?: Record<string, unknown>
): void {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(data ?? {}),
  };
  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (event: string, data?: Record<string, unknown>) =>
    writeLog("info", event, data),
  warn: (event: string, data?: Record<string, unknown>) =>
    writeLog("warn", event, data),
  error: (event: string, data?: Record<string, unknown>) =>
    writeLog("error", event, data),
};
