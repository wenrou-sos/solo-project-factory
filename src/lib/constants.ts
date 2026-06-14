export const CONFIG_ID = "default";

export const DEFAULT_CONFIG = {
  counterFilePath: "C:/Users/61685/.claude/skills/aitask/.counter",
  projectRootPath: "D:\\proje",
  githubOwner: "wenrou-sos",
  githubVisibility: "public",
};

export const ITEM_TYPES = {
  INITIAL_BUILD: "INITIAL_BUILD",
  BUG_FIX: "BUG_FIX",
  FEATURE_ITERATION: "FEATURE_ITERATION",
} as const;

export const ITEM_TYPE_LABELS: Record<string, string> = {
  INITIAL_BUILD: "0-1 项目",
  BUG_FIX: "Bug 修复",
  FEATURE_ITERATION: "新功能迭代",
};

export const PROJECT_STATUS_LABELS: Record<string, string> = {
  WAITING_FOR_TRAE: "等待 Trae",
  VALIDATING: "验证中",
  VALIDATION_COMPLETED: "验证完成",
  COMMITTED: "已提交",
  FAILED: "失败",
};

export const ITEM_STATUS_LABELS: Record<string, string> = {
  WAITING_FOR_TRAE: "等待 Trae",
  VALIDATING: "验证中",
  VALIDATION_COMPLETED: "验证完成",
  READY_TO_COMMIT: "待提交",
  COMMITTED: "已提交",
  FAILED: "失败",
};
