import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  GitCommitHorizontal,
  PlayCircle,
  Plus,
} from "lucide-react";
import { commitItemAction, createItemAction, validateItemAction } from "@/app/actions";
import { CopyButton } from "@/components/copy-button";
import { ITEM_STATUS_LABELS, ITEM_TYPE_LABELS, ITEM_TYPES, PROJECT_STATUS_LABELS } from "@/lib/constants";
import { getProjectDetail } from "@/lib/db";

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

export default async function ProjectDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Search>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const project = getProjectDetail(id);

  if (!project) {
    notFound();
  }

  return (
    <main className="min-h-screen">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <div>
            <Link href="/" className="mb-2 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-950">
              <ArrowLeft className="size-4" />
              返回项目列表
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-normal text-slate-950">{project.name}</h1>
              <StatusPill status={project.status} />
            </div>
            <p className="mt-1 text-sm text-slate-600">{project.description}</p>
          </div>
          <a
            href={project.githubRepoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-medium text-white hover:bg-slate-800"
          >
            GitHub
            <ExternalLink className="size-4" />
          </a>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-6 px-6 py-6">
        <Alert searchParams={query} />

        <section className="grid gap-4 rounded-lg border border-slate-200 bg-white p-5 md:grid-cols-4">
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500">文件夹</div>
            <div className="mt-2 flex items-center gap-2">
              <code className="rounded bg-slate-100 px-2 py-1 text-xs">{project.folderName}</code>
              <CopyButton value={project.localPath} label="路径" />
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500">本地路径</div>
            <div className="mt-2 truncate text-sm text-slate-700">{project.localPath}</div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500">最后提交</div>
            <div className="mt-2">
              {project.lastCommitUrl ? (
                <a
                  href={project.lastCommitUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 truncate text-sm text-slate-700 hover:text-slate-950 hover:underline"
                >
                  {project.lastCommitMessage}
                  <ExternalLink className="size-3.5 shrink-0" />
                </a>
              ) : (
                <span className="text-sm text-slate-400">暂无</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase text-slate-500">commit hash</div>
            <div className="mt-2 truncate font-mono text-xs text-slate-700">{project.lastCommitHash ?? "暂无"}</div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="grid gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">子项时间线</h2>
              <span className="text-sm text-slate-500">{project.items.length} 个子项</span>
            </div>

            {project.items.map((item) => (
              <article key={item.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700">
                        {ITEM_TYPE_LABELS[item.type] ?? item.type}
                      </span>
                      <StatusPill status={item.status} />
                    </div>
                    <h3 className="mt-3 text-lg font-semibold">{item.title}</h3>
                    <p className="mt-1 text-sm text-slate-600">{item.description}</p>
                  </div>
                  <CopyButton value={item.prompt} label="复制提示词" />
                </div>

                <div className="mt-4 grid gap-4">
                  <div>
                    <div className="mb-2 text-xs font-semibold uppercase text-slate-500">Trae 提示词</div>
                    <pre className="max-h-48 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-700">
                      {item.prompt}
                    </pre>
                  </div>

                  {item.validationCommand && (
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase text-slate-500">验证命令</span>
                        <CopyButton value={item.validationCommand} />
                      </div>
                      <pre className="max-h-28 overflow-auto rounded-md border border-slate-200 bg-slate-950 p-3 text-xs leading-5 text-slate-100">
                        {item.validationCommand}
                      </pre>
                    </div>
                  )}

                  {item.validationOutput && (
                    <div>
                      <div className="mb-2 text-xs font-semibold uppercase text-slate-500">验证输出</div>
                      <pre className="max-h-72 overflow-auto rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-700">
                        {item.validationOutput}
                      </pre>
                    </div>
                  )}

                  {item.commitUrl && (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
                      <div className="font-medium">已提交：{item.commitMessage}</div>
                      <a
                        href={item.commitUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1.5 hover:underline"
                      >
                        {item.commitHash}
                        <ExternalLink className="size-3.5" />
                      </a>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-4">
                    <form action={validateItemAction}>
                      <input type="hidden" name="itemId" value={item.id} />
                      <button className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">
                        <PlayCircle className="size-4" />
                        已完成，开始验证
                      </button>
                    </form>

                    <form action={commitItemAction} className="flex flex-wrap gap-2">
                      <input type="hidden" name="itemId" value={item.id} />
                      <input
                        name="commitMessage"
                        placeholder="手填 commit message"
                        className="h-9 min-w-64 rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-slate-500"
                      />
                      <button className="inline-flex h-9 items-center gap-2 rounded-md bg-slate-950 px-3 text-sm font-medium text-white hover:bg-slate-800">
                        <GitCommitHorizontal className="size-4" />
                        提交到 GitHub
                      </button>
                    </form>
                  </div>

                  {!!item.logs.length && (
                    <details className="rounded-md border border-slate-200 bg-white">
                      <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-slate-700">最近命令日志</summary>
                      <div className="divide-y divide-slate-200">
                        {item.logs.map((log) => (
                          <div key={log.id} className="p-3">
                            <div className="flex items-center justify-between gap-3 text-xs">
                              <span className={log.level === "error" ? "font-medium text-rose-700" : "font-medium text-slate-700"}>
                                {log.message}
                              </span>
                              <span className="text-slate-400">{log.createdAt.toLocaleString("zh-CN")}</span>
                            </div>
                            {log.output && (
                              <pre className="mt-2 max-h-36 overflow-auto rounded bg-slate-50 p-2 text-xs leading-5 text-slate-600">
                                {log.output}
                              </pre>
                            )}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                </div>
              </article>
            ))}
          </div>

          <aside className="grid content-start gap-4">
            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center gap-2">
                <Plus className="size-5 text-slate-600" />
                <h2 className="text-base font-semibold">新增子项</h2>
              </div>
              <form action={createItemAction} className="grid gap-4">
                <input type="hidden" name="projectId" value={project.id} />
                <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                  类型
                  <select
                    name="type"
                    className="h-10 rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-slate-500"
                  >
                    <option value={ITEM_TYPES.BUG_FIX}>Bug 修复</option>
                    <option value={ITEM_TYPES.FEATURE_ITERATION}>新功能迭代</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                  标题
                  <input
                    name="title"
                    placeholder="例如：修复任务删除失败"
                    className="h-10 rounded-md border border-slate-300 px-3 text-sm font-normal outline-none focus:border-slate-500"
                  />
                </label>
                <label className="grid gap-1.5 text-sm font-medium text-slate-700">
                  bug 描述或功能点
                  <textarea
                    name="description"
                    rows={6}
                    placeholder="这段内容会作为 feature-bug-investigation 的功能点参数。"
                    className="resize-none rounded-md border border-slate-300 px-3 py-2 text-sm font-normal outline-none focus:border-slate-500"
                  />
                </label>
                <button className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-slate-950 px-4 text-sm font-medium text-white hover:bg-slate-800">
                  创建子项
                </button>
              </form>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="mb-4 flex items-center gap-2">
                <CheckCircle2 className="size-5 text-slate-600" />
                <h2 className="text-base font-semibold">项目日志</h2>
              </div>
              <div className="grid gap-3">
                {project.logs.map((log) => (
                  <div key={log.id} className="rounded-md border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className={log.level === "error" ? "font-medium text-rose-700" : "font-medium text-slate-700"}>
                        {log.message}
                      </span>
                      <span className="text-slate-400">{log.createdAt.toLocaleString("zh-CN")}</span>
                    </div>
                    {log.output && (
                      <pre className="mt-2 max-h-32 overflow-auto rounded bg-slate-50 p-2 text-xs leading-5 text-slate-600">
                        {log.output}
                      </pre>
                    )}
                  </div>
                ))}
                {!project.logs.length && <div className="text-sm text-slate-500">暂无日志。</div>}
              </div>
            </section>
          </aside>
        </section>
      </div>
    </main>
  );
}
