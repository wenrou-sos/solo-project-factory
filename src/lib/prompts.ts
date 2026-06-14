import { ITEM_TYPE_LABELS, ITEM_TYPES } from "@/lib/constants";

type PromptInput = {
  projectName: string;
  projectDescription: string;
  folderName: string;
  localPath: string;
  itemType: string;
  itemTitle: string;
  itemDescription: string;
};

export function buildTraePrompt(input: PromptInput) {
  const typeLabel = ITEM_TYPE_LABELS[input.itemType] ?? input.itemType;

  if (input.itemType === ITEM_TYPES.INITIAL_BUILD) {
    return [
      `请在目录 ${input.localPath} 内生成一个完整可运行的 Next.js 全栈项目。`,
      "",
      `项目名称：${input.projectName}`,
      `项目文件夹：${input.folderName}`,
      `项目目标：${input.projectDescription}`,
      "",
      "核心要求：",
      "- 使用 TypeScript。",
      "- 提供清晰的任务管理界面。",
      "- 至少支持任务创建、编辑、状态流转、删除和列表筛选。",
      "- 代码生成后确保 package.json、README 和基础启动脚本存在。",
      "- 不要修改目录外的文件。",
    ].join("\n");
  }

  return [
    `请在目录 ${input.localPath} 内完成一次${typeLabel}。`,
    "",
    `项目名称：${input.projectName}`,
    `子项标题：${input.itemTitle}`,
    `需求描述：${input.itemDescription}`,
    "",
    "要求：",
    "- 只修改该项目目录内的文件。",
    "- 保持现有技术栈和代码风格。",
    "- 完成后确保项目仍可安装、构建和运行。",
  ].join("\n");
}

export function buildValidationPrompt(
  itemType: string,
  itemDescription: string,
  localPath: string,
) {
  if (itemType === ITEM_TYPES.INITIAL_BUILD) {
    return [
      "请使用 real-bug-investigation skill 验证这个 0-1 新项目。",
      `项目地址：${localPath}`,
      "请按 skill 要求读取完整相关代码路径，必要时运行项目验证，并输出用户可读的问题报告。",
    ].join("\n");
  }

  return [
    "请使用 feature-bug-investigation skill 验证这个功能范围。",
    `参数1，功能点：${itemDescription}`,
    `参数2，项目地址：${localPath}`,
    "请只报告与该功能点相关、代码证据支持、可复现的用户可见问题。",
  ].join("\n");
}
