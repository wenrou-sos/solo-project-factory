import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type CommandResult = {
  command: string;
  stdout: string;
  stderr: string;
};

export class CommandError extends Error {
  result: CommandResult;

  constructor(message: string, result: CommandResult) {
    super(message);
    this.name = "CommandError";
    this.result = result;
  }
}

function formatCommand(command: string, args: string[]) {
  return [command, ...args.map((arg) => (/\s/.test(arg) ? `"${arg}"` : arg))].join(" ");
}

async function resolveCodexScript() {
  if (process.platform !== "win32") {
    return null;
  }

  const { stdout } = await execFileAsync("where.exe", ["codex"], {
    windowsHide: true,
  });
  const script = stdout
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.toLowerCase().endsWith(".ps1"));

  return script ?? null;
}

export async function runCommand(
  command: string,
  args: string[],
  cwd: string,
  timeoutMs = 120_000,
): Promise<CommandResult> {
  const displayCommand = formatCommand(command, args);

  try {
    if (command === "codex" && process.platform === "win32") {
      const codexScript = await resolveCodexScript();
      if (!codexScript) {
        throw new Error("未找到 codex.ps1，请确认 Codex CLI 已加入 PATH。");
      }

      const { stdout, stderr } = await execFileAsync(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", codexScript, ...args],
        {
          cwd,
          timeout: timeoutMs,
          maxBuffer: 20 * 1024 * 1024,
          windowsHide: true,
        },
      );

      return { command: displayCommand, stdout, stderr };
    }

    const { stdout, stderr } = await execFileAsync(command, args, {
      cwd,
      timeout: timeoutMs,
      maxBuffer: 20 * 1024 * 1024,
      windowsHide: true,
    });

    return { command: displayCommand, stdout, stderr };
  } catch (error) {
    const err = error as NodeJS.ErrnoException & {
      stdout?: string;
      stderr?: string;
    };
    const result = {
      command: displayCommand,
      stdout: err.stdout ?? "",
      stderr: err.stderr ?? err.message,
    };

    throw new CommandError(`命令执行失败：${displayCommand}`, result);
  }
}
