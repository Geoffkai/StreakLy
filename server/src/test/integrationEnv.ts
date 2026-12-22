import fs from "node:fs";
import path from "node:path";
import { config, parse } from "dotenv";
import { assertSeparateTestDb } from "./dbGuard";

const testPath = path.resolve(__dirname, "../../.env.test");
const prodPath = path.resolve(__dirname, "../../.env");

if (!fs.existsSync(testPath)) {
  throw new Error(
    "Integration tests need server/.env.test pointing at a separate Supabase project (see .env.test.example)",
  );
}

const prodEnv = fs.existsSync(prodPath) ? parse(fs.readFileSync(prodPath)) : null;
assertSeparateTestDb(parse(fs.readFileSync(testPath)), prodEnv);

//override so .env.test wins over anything already in the shell or .env
config({ path: testPath, override: true, quiet: true });
process.env.RATE_LIMIT = "off";
