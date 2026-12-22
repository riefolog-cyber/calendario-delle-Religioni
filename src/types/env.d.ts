/// <reference types="vite/client" />

declare module 'better-sqlite3' {
  interface Statement {
    get(...params: unknown[]): Record<string, unknown> | undefined;
    run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  }
  interface DatabaseInstance {
    pragma(source: string): unknown;
    exec(source: string): this;
    prepare(source: string): Statement;
    close(): void;
  }
  interface DatabaseConstructor {
    new (filename: string, options?: Record<string, unknown>): DatabaseInstance;
  }
  const Database: DatabaseConstructor;
  export default Database;
}
