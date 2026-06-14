import Link from "next/link";
import { ExternalLink, Folder, GitBranch, Plus, Settings, ShieldCheck } from "lucide-react";
import {
  createProjectAction,
  ensureConfig,
  testConfigAction,
  updateConfigAction,
} from "@/app/actions";
import { CopyButton } from "@/components/copy-button";
import { ITEM_STATUS_LABELS, PROJECT_STATUS_LABELS } from "@/lib/constants";
import { listProjects } from "@/lib/db";

type Search = Record<string, string | string[] | undefined>;

function searchValue(searchParams: Search, key: string) {
  const value = searchParams[key];
  return Array.isArray(value) ? value[0] : value;
}

function Alert({ searchParams }: { searchParams: Search }) {
  const notice = searchValue(searchParams, "notice");
  const error = searchValue(searchParams, "error");

  if (!notice && !error) {
    return null;
  }

  return (
    <div
      className={`rounded-md border px-4 py-3 text-sm ${
        error
          ? "border-rose-200 bg-rose-50 text-rose-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
    >
      <pre className="whitespace-pre-wrap font-sans">{error ?? notice}</pre>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const label = PROJECT_STATUS_LABELS[status] ?? ITEM_STATUS_LABELS[status] ?? status;
  const tone =
    status === "COMMITTED"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : status === "FAILED"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : status === "VALIDATING"
          ? "border-amber-200 bg-amber-50 text-amber-700"
          : "border-slate-200 bg-white text-slate-700";

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${tone}`}>
      {label}
    </span>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const params = await searchParams;
  const config = await ensureConfig();
  const projects = listProjects();

  return (
    <main className="min-h-screen">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <h1 className="text-2xl font-semibold tracking-normal text-slate-950">项目生成管理台</h1>
            <p className="mt-1 text-sm text-slate-600">
              管理 label 项目、Trae 提示词、Codex 验证和 GitHub 提交记录
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Folder className="size-4" />
            <span>{config.projectRootPath}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6">
        <Alert searchParams={params} />

        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <Settings className="size-5 text-slate-600" />
              <h2 className="text-base font-semibold">系统配置</h2>
            </div>
            <form action={updateConfigAction} className="grid gap-4">
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                计数文件路径
                <input
                  name="counterFilePath"
                  defaultValue={config.counterFilePath}
                  className="h-10 rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-slate-500"
                />
              </label>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                项目生成根目录
                <input
                  name="projectRootPath"
                  defaultValue={config.projectRootPath}
                  className="h-10 rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-slate-500"
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                  GitHub owner
                  <input
                    name="githubOwner"
                    defaultValue={config.githubOwner}
                    className="h-10 rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-slate-500"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                  仓库可见性
                  <select
                    name="githubVisibility"
                    defaultValue={config.githubVisibility}
                    className="h-10 rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-slate-500"
                  >
                    <option value="public">public</option>
                    <option value="private">private</option>
                  </select>
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="inline-flex h-10 items-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-medium text-white hover:bg-slate-800">
                  保存配置
                </button>
                <button
                  formAction={testConfigAction}
                  className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <ShieldCheck className="size-4" />
                  测试配置
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center gap-2">
              <Plus className="size-5 text-slate-600" />
              <h2 className="text-base font-semibold">创建项目</h2>
            </div>
            <form action={createProjectAction} className="grid gap-4">
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                项目名和文件夹名会自动使用计数器生成，例如当前计数器为 58 时创建
                <code className="mx-1 rounded bg-white px-1.5 py-0.5 text-xs">label-058</code>。
              </div>
              <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                项目描述
                <textarea
                  name="description"
                  rows={7}
                  placeholder="写清楚 Trae 需要生成的 0-1 项目目标、功能范围和偏好。"
                  className="resize-none rounded-md border border-slate-300 px-3 py-2 text-sm font-normal outline-none focus:border-slate-500"
                />
              </label>
              <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-medium text-white hover:bg-slate-800">
                <GitBranch className="size-4" />
                创建 label 项目并初始化 GitHub
              </button>
            </form>
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold">项目列表</h2>
            <span className="text-sm text-slate-500">{projects.length} 个项目</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">项目</th>
                  <th className="px-5 py-3 font-semibold">文件夹</th>
                  <th className="px-5 py-3 font-semibold">状态</th>
                  <th className="px-5 py-3 font-semibold">GitHub</th>
                  <th className="px-5 py-3 font-semibold">最后提交</th>
                  <th className="px-5 py-3 font-semibold">子项</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {projects.map((project) => (
                  <tr key={project.id} className="align-top hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <Link href={`/projects/${project.id}`} className="font-medium text-slate-950 hover:underline">
                        {project.name}
                      </Link>
                      <div className="mt-1 max-w-[280px] truncate text-xs text-slate-500">{project.localPath}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <code className="rounded bg-slate-100 px-2 py-1 text-xs">{project.folderName}</code>
                        <CopyButton value={project.localPath} label="路径" />
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <StatusPill status={project.status} />
                    </td>
                    <td className="px-5 py-4">
                      <a
                        href={project.githubRepoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-slate-700 hover:text-slate-950 hover:underline"
                      >
                        仓库
                        <ExternalLink className="size-3.5" />
                      </a>
                    </td>
                    <td className="px-5 py-4">
                      {project.lastCommitUrl ? (
                        <a
                          href={project.lastCommitUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-[260px] items-center gap-1.5 truncate text-slate-700 hover:text-slate-950 hover:underline"
                        >
                          {project.lastCommitMessage}
                          <ExternalLink className="size-3.5 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-slate-400">暂无</span>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600">
                        {project.itemCount} 项
                      </span>
                    </td>
                  </tr>
                ))}
                {!projects.length && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                      暂无项目，先创建一个 label 项目。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
