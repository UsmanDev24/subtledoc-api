import { drizzle } from "drizzle-orm/node-postgres";
import { relations } from "./relations"


export const db = drizzle(process.env.DATABASE_URL!, { relations })
export type DrizzleDatabase = typeof db;

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export type DBOrTx = DrizzleDatabase | Tx;

