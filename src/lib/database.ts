import { db, DatabaseClient } from '../db/db';

export class Database {
  private static instance: Database;

  private constructor() {
    // Use the new database connection
  }

  public static getInstance(): Database {
    if (!Database.instance) {
      Database.instance = new Database();
    }
    return Database.instance;
  }

  public async query(text: string, params?: any[]): Promise<any> {
    return await db.query(text, params);
  }

  public async getClient(): Promise<DatabaseClient> {
    return await db.getClient();
  }

  public async transaction<T>(callback: (client: DatabaseClient) => Promise<T>): Promise<T> {
    return await db.transaction(callback);
  }

  public async close(): Promise<void> {
    await db.close();
  }
}

export default Database.getInstance();
