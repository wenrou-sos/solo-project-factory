"use server";

import { constants as fsConstants, promises as fs } from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ITEM_TYPES } from "@/lib/constants";
import { CommandError, runCommand } from "@/lib/commands";
import {
  createProjectItemRecord,
  createProjectRecord,
  ensureConfigRecord,
  getProject,
  getProjectByItem,
  getProjectItem,
  logRecord,
  updateCommit,
  updateConfigRecord,
  updateItemValidation,
  updateProjectStatus,
} from "@/lib/db";
import { buildTraePrompt, buildValidationPrompt } from "@/lib/prompts";

function redirectPath(basePath: string, key: "notice" | "error", message: string) {
  return `${basePath}?${key}=${encodeURIComponent(message)}`;
}

function errorMessage(error: unknown) {
  if (error instanceof CommandError) {
    return `${error.message}\n${error.result.stderr || error.result.stdout}`;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "未知错误";
}

function formText(formData: FormData, key: string, fallback = "") {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : fallback;
}

export async function ensureConfig() {
  return ensureConfigRecord();
}

async function logActivity(input: {
  projectId: string;
  projectItemId?: string;
  level?: string;
  message: string;
  output?: string;
}) {
  logRecord(input);
}

async function runAndLog(input: {
  projectId: string;
  projectItemId?: string;
  command: string;
  args: string[];
  cwd: string;
  timeoutMs?: number;
}) {
  try {
    const result = await runCommand(
      input.command,
      input.args,
      input.cwd,
      input.timeoutMs,
    );
    await logActivity({
      projectId: input.projectId,
      projectItemId: input.projectItemId,
      message: result.command,
      output: [result.stdout, result.stderr].filter(Boolean).join("\n"),
    });
    return result;
  } catch (error) {
    if (error instanceof CommandError) {
      await logActivity({
        projectId: input.projectId,
        projectItemId: input.projectItemId,
        level: "error",
        message: error.result.command,
        output: [error.result.stdout, error.result.stderr].filter(Boolean).join("\n"),
      });
    }

    throw error;
  }
}

async function pathExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readCounter(counterFilePath: string) {
  const raw = await fs.readFile(counterFilePath, "utf8");
  const value = Number.parseInt(raw.trim(), 10);

  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`计数文件不是有效数字：${counterFilePath}`);
  }

  return value;
}

function buildFolderName(counter: number) {
  return `label-${counter.toString().padStart(3, "0")}`;
}

function buildGitignore() {
  return [
    "node_modules/",
    ".next/",
    "out/",
    "dist/",
    "build/",
    ".env",
    ".env.*",
    "!.env.example",
    "npm-debug.log*",
    "yarn-debug.log*",
    "yarn-error.log*",
    "pnpm-debug.log*",
    "*.tsbuildinfo",
    ".DS_Store",
    "Thumbs.db",
    "data/",
    "*.db",
    "*.db-shm",
    "*.db-wal",
    "",
  ].join("\n");
}

async function assertRepoDoesNotExist(owner: string, repo: string) {
  try {
    await runCommand("gh", ["repo", "view", `${owner}/${repo}`], process.cwd());
  } catch {
    return;
  }

  throw new Error(`GitHub 仓库已存在：${owner}/${repo}`);
}

function commitUrl(repoUrl: string, hash: string) {
  return `${repoUrl.replace(/\.git$/, "")}/commit/${hash}`;
}

async function hasGeneratedCode(localPath: string) {
  if (await pathExists(path.join(localPath, "package.json"))) {
    return true;
  }

  const entries = await fs.readdir(localPath);
  return entries.some((entry) => ![".git", ".gitignore", "PROMPT.md", "README.md"].includes(entry));
}

export async function updateConfigAction(formData: FormData) {
  let target = "/";

  try {
    await ensureConfig();
    updateConfigRecord({
      counterFilePath: formText(formData, "counterFilePath"),
      projectRootPath: formText(formData, "projectRootPath"),
      githubOwner: formText(formData, "githubOwner"),
      githubVisibility: formText(formData, "githubVisibility", "public"),
    });
    revalidatePath("/");
    target = redirectPath("/", "notice", "配置已保存。");
  } catch (error) {
    target = redirectPath("/", "error", errorMessage(error));
  }

  redirect(target);
}

export async function testConfigAction() {
  let target = "/";

  try {
    const config = await ensureConfig();
    await fs.access(config.counterFilePath, fsConstants.R_OK | fsConstants.W_OK);
    await readCounter(config.counterFilePath);
    const rootStat = await fs.stat(config.projectRootPath);
    if (!rootStat.isDirectory()) {
      throw new Error(`项目根目录不是文件夹：${config.projectRootPath}`);
    }
    await runCommand("gh", ["auth", "status"], process.cwd());
    target = redirectPath("/", "notice", "配置检查通过：路径、计数文件和 GitHub CLI 都可用。");
  } catch (error) {
    target = redirectPath("/", "error", errorMessage(error));
  }

  redirect(target);
}

export async function createProjectAction(formData: FormData) {
  let target = "/";
  let projectId: string | undefined;

  try {
    const config = await ensureConfig();
    const description = formText(formData, "description");

    if (!description) {
      throw new Error("项目描述不能为空。");
    }

    const counter = await readCounter(config.counterFilePath);
    const folderName = buildFolderName(counter);
    const name = folderName;
    const localPath = path.join(config.projectRootPath, folderName);
    const repoUrl = `https://github.com/${config.githubOwner}/${folderName}`;

    if (await pathExists(localPath)) {
      throw new Error(`目标目录已存在：${localPath}`);
    }

    await assertRepoDoesNotExist(config.githubOwner, folderName);
    await fs.mkdir(localPath, { recursive: false });

    const prompt = buildTraePrompt({
      projectName: name,
      projectDescription: description,
      folderName,
      localPath,
      itemType: ITEM_TYPES.INITIAL_BUILD,
      itemTitle: "0-1 项目生成",
      itemDescription: description,
    });

    await fs.writeFile(path.join(localPath, "PROMPT.md"), prompt, "utf8");
    await fs.writeFile(path.join(localPath, ".gitignore"), buildGitignore(), "utf8");

    const { project, item } = createProjectRecord({
      name,
      description,
      folderName,
      localPath,
      githubRepoUrl: repoUrl,
      prompt,
    });
    projectId = project.id;
    const itemId = item.id;

    await logActivity({
      projectId: project.id,
      projectItemId: itemId,
      message: `创建项目目录：${localPath}`,
    });
    await runAndLog({ projectId: project.id, projectItemId: itemId, command: "git", args: ["init"], cwd: localPath });
    await runAndLog({ projectId: project.id, projectItemId: itemId, command: "git", args: ["add", "PROMPT.md", ".gitignore"], cwd: localPath });
    await runAndLog({
      projectId: project.id,
      projectItemId: itemId,
      command: "git",
      args: ["commit", "-m", "chore: initialize project prompt"],
      cwd: localPath,
    });
    await runAndLog({
      projectId: project.id,
      projectItemId: itemId,
      command: "gh",
      args: [
        "repo",
        "create",
        `${config.githubOwner}/${folderName}`,
        config.githubVisibility === "private" ? "--private" : "--public",
        "--source",
        ".",
        "--remote",
        "origin",
        "--push",
      ],
      cwd: localPath,
    });

    await fs.writeFile(config.counterFilePath, String(counter + 1), "utf8");
    await logActivity({
      projectId: project.id,
      projectItemId: itemId,
      message: `计数文件已更新：${counter} -> ${counter + 1}`,
    });

    revalidatePath("/");
    target = redirectPath(`/projects/${project.id}`, "notice", `项目 ${folderName} 已创建。`);
  } catch (error) {
    if (projectId) {
      updateProjectStatus(projectId, "FAILED");
    }
    target = redirectPath(projectId ? `/projects/${projectId}` : "/", "error", errorMessage(error));
  }

  redirect(target);
}

export async function createItemAction(formData: FormData) {
  const projectId = formText(formData, "projectId");
  let target = `/projects/${projectId}`;

  try {
    const project = getProject(projectId);
    if (!project) {
      throw new Error("项目不存在。");
    }
    const type = formText(formData, "type");
    const title = formText(formData, "title");
    const description = formText(formData, "description");

    if (type !== ITEM_TYPES.BUG_FIX && type !== ITEM_TYPES.FEATURE_ITERATION) {
      throw new Error("只能手动创建 bug 修复或新功能迭代子项。");
    }

    if (!title || !description) {
      throw new Error("子项标题和描述不能为空。");
    }

    const prompt = buildTraePrompt({
      projectName: project.name,
      projectDescription: project.description,
      folderName: project.folderName,
      localPath: project.localPath,
      itemType: type,
      itemTitle: title,
      itemDescription: description,
    });

    createProjectItemRecord({
      projectId,
      type,
      title,
      description,
      prompt,
    });
    updateProjectStatus(projectId, "WAITING_FOR_TRAE");

    revalidatePath(`/projects/${projectId}`);
    target = redirectPath(`/projects/${projectId}`, "notice", "子项已创建。");
  } catch (error) {
    target = redirectPath(`/projects/${projectId}`, "error", errorMessage(error));
  }

  redirect(target);
}

export async function validateItemAction(formData: FormData) {
  const itemId = formText(formData, "itemId");
  let target = "/";

  try {
    const item = getProjectItem(itemId);
    const project = getProjectByItem(itemId);
    if (!item || !project) {
      throw new Error("子项不存在。");
    }
    target = `/projects/${item.projectId}`;

    if (!(await hasGeneratedCode(project.localPath))) {
      throw new Error("项目目录中还没有检测到代码文件。请先让 Trae 在该目录生成或修改代码。");
    }

    const validationPrompt = buildValidationPrompt(
      item.type,
      item.description,
      project.localPath,
    );

    updateItemValidation({
      itemId: item.id,
      status: "VALIDATING",
      validationCommand: `codex exec --cd "${project.localPath}" ...`,
    });
    updateProjectStatus(item.projectId, "VALIDATING");

    const result = await runAndLog({
      projectId: item.projectId,
      projectItemId: item.id,
      command: "codex",
      args: [
        "exec",
        "--cd",
        project.localPath,
        "--sandbox",
        "danger-full-access",
        "--ask-for-approval",
        "never",
        validationPrompt,
      ],
      cwd: project.localPath,
      timeoutMs: 15 * 60_000,
    });

    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    updateItemValidation({
      itemId: item.id,
      status: "VALIDATION_COMPLETED",
      validationCommand: result.command,
      validationOutput: output || "Codex 没有返回输出。",
    });
    updateProjectStatus(item.projectId, "VALIDATION_COMPLETED");

    revalidatePath(`/projects/${item.projectId}`);
    target = redirectPath(`/projects/${item.projectId}`, "notice", "验证已完成，输出已保存。");
  } catch (error) {
    if (itemId) {
      const item = getProjectItem(itemId);
      if (item) {
        updateItemValidation({
          itemId,
          status: "FAILED",
          validationOutput: errorMessage(error),
        });
        updateProjectStatus(item.projectId, "FAILED");
        target = `/projects/${item.projectId}`;
      }
    }
    target = redirectPath(target, "error", errorMessage(error));
  }

  redirect(target);
}

export async function commitItemAction(formData: FormData) {
  const itemId = formText(formData, "itemId");
  let target = "/";

  try {
    const item = getProjectItem(itemId);
    const project = getProjectByItem(itemId);
    if (!item || !project) {
      throw new Error("子项不存在。");
    }
    target = `/projects/${item.projectId}`;
    const message = formText(formData, "commitMessage");

    if (!message) {
      throw new Error("commit message 不能为空。");
    }

    const status = await runAndLog({
      projectId: item.projectId,
      projectItemId: item.id,
      command: "git",
      args: ["status", "--porcelain"],
      cwd: project.localPath,
    });

    if (!status.stdout.trim()) {
      throw new Error("当前没有可提交的 Git 改动。");
    }

    await runAndLog({ projectId: item.projectId, projectItemId: item.id, command: "git", args: ["add", "."], cwd: project.localPath });
    await runAndLog({
      projectId: item.projectId,
      projectItemId: item.id,
      command: "git",
      args: ["commit", "-m", message],
      cwd: project.localPath,
    });
    await runAndLog({ projectId: item.projectId, projectItemId: item.id, command: "git", args: ["push"], cwd: project.localPath });

    const log = await runAndLog({
      projectId: item.projectId,
      projectItemId: item.id,
      command: "git",
      args: ["log", "-1", "--pretty=format:%H%n%s"],
      cwd: project.localPath,
    });
    const [hash, ...messageLines] = log.stdout.split(/\r?\n/);
    const lastMessage = messageLines.join("\n").trim() || message;
    const url = commitUrl(project.githubRepoUrl, hash.trim());

    updateCommit({
      projectId: item.projectId,
      itemId: item.id,
      status: "COMMITTED",
      message: lastMessage,
      hash: hash.trim(),
      url,
    });

    revalidatePath("/");
    revalidatePath(`/projects/${item.projectId}`);
    target = redirectPath(`/projects/${item.projectId}`, "notice", "已提交并推送到 GitHub。");
  } catch (error) {
    target = redirectPath(target, "error", errorMessage(error));
  }

  redirect(target);
}
