import { customType } from "drizzle-orm/pg-core";


export const byteaBase64 = customType<{ data: string; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
  toDriver(value: string): Buffer {
    return Buffer.from(value, "base64");
  },
  fromDriver(value: Buffer): string {
    return value.toString("base64");
  },
});