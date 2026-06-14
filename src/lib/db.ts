import { mkdirSync } from "node:fs";
import path from "node:path";
import { CONFIG_ID, DEFAULT_CONFIG } from "@/lib/constants";

const runtimeRequire = eval("require") as NodeRequire;
const { DatabaseSync } = runtimeRequire("node:sqlite") as {
  DatabaseSync: new (path: string) => Database;
};

type Database = {
  exec(sql: string): void;
  prepare(sql: string): Statement;
};

type Statement = {
  get(...values: unknown[]): Record<string, unknown> | undefined;
  all(...values: unknown[]): Record<string, unknown>[];
  run(...values: unknown[]): unknown;
};

export type AppConfigRecord = {
  id: string;
  counterFilePath: string;
  projectRootPath: string;
  githubOwner: string;
  githubVisibility: string;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectRecord = {
  id: string;
  name: string;
  description: string;
  folderName: string;
  localPath: string;
  githubRepoUrl: string;
  status: string;
  lastCommitHash: string | null;
  lastCommitMessage: string | null;
  lastCommitUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ProjectItemRecord = {
  id: string;
  projectId: string;
  type: string;
  title: string;
  description: string;
  prompt: string;
  validationCommand: string | null;
  validationOutput: string | null;
  status: string;
  commitMessage: string | null;
  commitHash: string | null;
  commitUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type ActivityLogRecord = {
  id: string;
  projectId: string;
  projectItemId: string | null;
  level: string;
  message: string;
  output: string | null;
  createdAt: Date;
};

let db: Database | undefined;

function now() {
  return new Date().toISOString();
}

function id() {
  return crypto.randomUUID();
}

function date(value: unknown) {
  return new Date(String(value));
}

function nullable(value: unknown) {
  return value == null ? null : String(value);
}

function mapConfig(row: Record<string, unknown>): AppConfigRecord {
  return {
    id: String(row.id),
    counterFilePath: String(row.counterFilePath),
    projectRootPath: String(row.projectRootPath),
    githubOwner: String(row.githubOwner),
    githubVisibility: String(row.githubVisibility),
    createdAt: date(row.createdAt),
    updatedAt: date(row.updatedAt),
  };
}

function mapProject(row: Record<string, unknown>): ProjectRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    description: String(row.description),
    folderName: String(row.folderName),
    localPath: String(row.localPath),
    githubRepoUrl: String(row.githubRepoUrl),
    status: String(row.status),
    lastCommitHash: nullable(row.lastCommitHash),
    lastCommitMessage: nullable(row.lastCommitMessage),
    lastCommitUrl: nullable(row.lastCommitUrl),
    createdAt: date(row.createdAt),
    updatedAt: date(row.updatedAt),
  };
}

function mapItem(row: Record<string, unknown>): ProjectItemRecord {
  return {
    id: String(row.id),
    projectId: String(row.projectId),
    type: String(row.type),
    title: String(row.title),
    description: String(row.description),
    prompt: String(row.prompt),
    validationCommand: nullable(row.validationCommand),
    validationOutput: nullable(row.validationOutput),
    status: String(row.status),
    commitMessage: nullable(row.commitMessage),
    commitHash: nullable(row.commitHash),
    commitUrl: nullable(row.commitUrl),
    createdAt: date(row.createdAt),
    updatedAt: date(row.updatedAt),
  };
}

function mapLog(row: Record<string, unknown>): ActivityLogRecord {
  return {
    id: String(row.id),
    projectId: String(row.projectId),
    projectItemId: nullable(row.projectItemId),
    level: String(row.level),
    message: String(row.message),
    output: nullable(row.output),
    createdAt: date(row.createdAt),
  };
}

export function getDb() {
  if (db) {
    return db;
  }

  const dataDir = path.join(process.cwd(), "data");
  mkdirSync(dataDir, { recursive: true });
  db = new DatabaseSync(path.join(dataDir, "app.db"));
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS AppConfig (
      id TEXT PRIMARY KEY,
      counterFilePath TEXT NOT NULL,
      projectRootPath TEXT NOT NULL,
      githubOwner TEXT NOT NULL,
      githubVisibility TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Project (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      folderName TEXT NOT NULL UNIQUE,
      localPath TEXT NOT NULL UNIQUE,
      githubRepoUrl TEXT NOT NULL,
      status TEXT NOT NULL,
      lastCommitHash TEXT,
      lastCommitMessage TEXT,
      lastCommitUrl TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ProjectItem (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      prompt TEXT NOT NULL,
      validationCommand TEXT,
      validationOutput TEXT,
      status TEXT NOT NULL,
      commitMessage TEXT,
      commitHash TEXT,
      commitUrl TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY(projectId) REFERENCES Project(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS ProjectItem_projectId_idx ON ProjectItem(projectId);

    CREATE TABLE IF NOT EXISTS ActivityLog (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      projectItemId TEXT,
      level TEXT NOT NULL,
      message TEXT NOT NULL,
      output TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY(projectId) REFERENCES Project(id) ON DELETE CASCADE,
      FOREIGN KEY(projectItemId) REFERENCES ProjectItem(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS ActivityLog_projectId_idx ON ActivityLog(projectId);
    CREATE INDEX IF NOT EXISTS ActivityLog_projectItemId_idx ON ActivityLog(projectItemId);
  `);

  return db;
}

export function ensureConfigRecord() {
  const database = getDb();
  const existing = database.prepare("SELECT * FROM AppConfig WHERE id = ?").get(CONFIG_ID);

  if (existing) {
    return mapConfig(existing);
  }

  const timestamp = now();
  database
    .prepare(
      "INSERT INTO AppConfig (id, counterFilePath, projectRootPath, githubOwner, githubVisibility, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .run(
      CONFIG_ID,
      DEFAULT_CONFIG.counterFilePath,
      DEFAULT_CONFIG.projectRootPath,
      DEFAULT_CONFIG.githubOwner,
      DEFAULT_CONFIG.githubVisibility,
      timestamp,
      timestamp,
    );

  return mapConfig(database.prepare("SELECT * FROM AppConfig WHERE id = ?").get(CONFIG_ID)!);
}

export function updateConfigRecord(input: {
  counterFilePath: string;
  projectRootPath: string;
  githubOwner: string;
  githubVisibility: string;
}) {
  getDb()
    .prepare(
      "UPDATE AppConfig SET counterFilePath = ?, projectRootPath = ?, githubOwner = ?, githubVisibility = ?, updatedAt = ? WHERE id = ?",
    )
    .run(input.counterFilePath, input.projectRootPath, input.githubOwner, input.githubVisibility, now(), CONFIG_ID);
  return ensureConfigRecord();
}

export function createProjectRecord(input: {
  name: string;
  description: string;
  folderName: string;
  localPath: string;
  githubRepoUrl: string;
  prompt: string;
}) {
  const timestamp = now();
  const projectId = id();
  const itemId = id();
  const database = getDb();

  database.exec("BEGIN");
  try {
    database
      .prepare(
        "INSERT INTO Project (id, name, description, folderName, localPath, githubRepoUrl, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        projectId,
        input.name,
        input.description,
        input.folderName,
        input.localPath,
        input.githubRepoUrl,
        "WAITING_FOR_TRAE",
        timestamp,
        timestamp,
      );
    database
      .prepare(
        "INSERT INTO ProjectItem (id, projectId, type, title, description, prompt, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        itemId,
        projectId,
        "INITIAL_BUILD",
        "0-1 项目生成",
        input.description,
        input.prompt,
        "WAITING_FOR_TRAE",
        timestamp,
        timestamp,
      );
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }

  return { project: getProject(projectId)!, item: getProjectItems(projectId)[0] };
}

export function createProjectItemRecord(input: {
  projectId: string;
  type: string;
  title: string;
  description: string;
  prompt: string;
}) {
  const timestamp = now();
  const itemId = id();
  getDb()
    .prepare(
      "INSERT INTO ProjectItem (id, projectId, type, title, description, prompt, status, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .run(
      itemId,
      input.projectId,
      input.type,
      input.title,
      input.description,
      input.prompt,
      "WAITING_FOR_TRAE",
      timestamp,
      timestamp,
    );
  return getProjectItem(itemId)!;
}

export function getProject(projectId: string) {
  const row = getDb().prepare("SELECT * FROM Project WHERE id = ?").get(projectId);
  return row ? mapProject(row) : null;
}

export function getProjectByItem(itemId: string) {
  const row = getDb()
    .prepare(
      "SELECT p.* FROM Project p INNER JOIN ProjectItem i ON i.projectId = p.id WHERE i.id = ?",
    )
    .get(itemId);
  return row ? mapProject(row) : null;
}

export function getProjectItem(itemId: string) {
  const row = getDb().prepare("SELECT * FROM ProjectItem WHERE id = ?").get(itemId);
  return row ? mapItem(row) : null;
}

export function getProjectItems(projectId: string) {
  return getDb()
    .prepare("SELECT * FROM ProjectItem WHERE projectId = ? ORDER BY createdAt ASC")
    .all(projectId)
    .map(mapItem);
}

export function listProjects() {
  return getDb()
    .prepare(
      `SELECT p.*, COUNT(i.id) AS itemCount
       FROM Project p
       LEFT JOIN ProjectItem i ON i.projectId = p.id
       GROUP BY p.id
       ORDER BY p.createdAt DESC`,
    )
    .all()
    .map((row) => ({ ...mapProject(row), itemCount: Number(row.itemCount ?? 0) }));
}

export function getProjectDetail(projectId: string) {
  const project = getProject(projectId);
  if (!project) {
    return null;
  }

  const items = getProjectItems(projectId).map((item) => ({
    ...item,
    logs: listItemLogs(item.id, 8),
  }));

  return {
    ...project,
    items,
    logs: listProjectLogs(projectId, 12),
  };
}

export function updateProjectStatus(projectId: string, status: string) {
  getDb()
    .prepare("UPDATE Project SET status = ?, updatedAt = ? WHERE id = ?")
    .run(status, now(), projectId);
}

export function updateItemValidation(input: {
  itemId: string;
  status: string;
  validationCommand?: string | null;
  validationOutput?: string | null;
}) {
  getDb()
    .prepare(
      "UPDATE ProjectItem SET status = ?, validationCommand = COALESCE(?, validationCommand), validationOutput = COALESCE(?, validationOutput), updatedAt = ? WHERE id = ?",
    )
    .run(input.status, input.validationCommand ?? null, input.validationOutput ?? null, now(), input.itemId);
}

export function updateCommit(input: {
  projectId: string;
  itemId: string;
  status: string;
  message: string;
  hash: string;
  url: string;
}) {
  const timestamp = now();
  const database = getDb();
  database.exec("BEGIN");
  try {
    database
      .prepare(
        "UPDATE ProjectItem SET status = ?, commitMessage = ?, commitHash = ?, commitUrl = ?, updatedAt = ? WHERE id = ?",
      )
      .run(input.status, input.message, input.hash, input.url, timestamp, input.itemId);
    database
      .prepare(
        "UPDATE Project SET status = ?, lastCommitMessage = ?, lastCommitHash = ?, lastCommitUrl = ?, updatedAt = ? WHERE id = ?",
      )
      .run(input.status, input.message, input.hash, input.url, timestamp, input.projectId);
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

export function logRecord(input: {
  projectId: string;
  projectItemId?: string;
  level?: string;
  message: string;
  output?: string;
}) {
  getDb()
    .prepare(
      "INSERT INTO ActivityLog (id, projectId, projectItemId, level, message, output, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .run(
      id(),
      input.projectId,
      input.projectItemId ?? null,
      input.level ?? "info",
      input.message,
      input.output ?? null,
      now(),
    );
}

export function listProjectLogs(projectId: string, limit: number) {
  return getDb()
    .prepare("SELECT * FROM ActivityLog WHERE projectId = ? ORDER BY createdAt DESC LIMIT ?")
    .all(projectId, limit)
    .map(mapLog);
}

export function listItemLogs(itemId: string, limit: number) {
  return getDb()
    .prepare("SELECT * FROM ActivityLog WHERE projectItemId = ? ORDER BY createdAt DESC LIMIT ?")
    .all(itemId, limit)
    .map(mapLog);
}
