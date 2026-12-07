/**
 * Create the first owner account (or reset an existing account to an owner with
 * a new password). Talks to whichever database DATABASE_URL points at, so for
 * production run it with the Supabase URL:
 *
 *   DATABASE_URL="postgresql://…" npm run create-owner
 *
 * It asks for name, email and password; the password is never echoed or logged.
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { hashPassword, passwordProblem } from "../src/lib/auth/password";

// Output stream that can be muted while a password is typed.
let muted = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!muted) process.stdout.write(chunk, encoding);
    done();
  },
});
const interactive = Boolean(process.stdin.isTTY);
const rl = createInterface({ input: process.stdin, output, terminal: interactive });
// The iterator buffers lines, so piped input isn't lost between questions.
const lines = rl[Symbol.asyncIterator]();

async function readLine() {
  const next = await lines.next();
  if (next.done) throw new Error("Input ended before every question was answered.");
  return next.value as string;
}

async function ask(question: string) {
  process.stdout.write(question);
  const answer = await readLine();
  if (!interactive) process.stdout.write("\n");
  return answer.trim();
}

async function askHidden(question: string) {
  process.stdout.write(question);
  muted = true;
  try {
    return await readLine();
  } finally {
    muted = false;
    process.stdout.write("\n");
  }
}

function describeTarget(url: string | undefined) {
  if (!url) return null;
  try {
    const u = new URL(url);
    return `${u.hostname}:${u.port || "5432"}${u.pathname}`;
  } catch {
    return "an unparseable DATABASE_URL";
  }
}

async function main() {
  // Fall back to .env for local use; a DATABASE_URL given on the command line wins.
  try {
    process.loadEnvFile();
  } catch {}
  const target = describeTarget(process.env.DATABASE_URL);
  if (!target) {
    console.error("DATABASE_URL is not set. Run: DATABASE_URL=\"postgresql://…\" npm run create-owner");
    process.exit(1);
  }
  if (process.env.DATABASE_URL!.includes("[YOUR-PASSWORD]")) {
    console.error("DATABASE_URL still contains [YOUR-PASSWORD]. Put the real database password in its place.");
    process.exit(1);
  }
  console.log(`Creating an owner account in ${target}\n`);

  const name = await ask("Name: ");
  if (!name) throw new Error("A name is required.");
  const emailCheck = z.email().safeParse((await ask("Email: ")).toLowerCase());
  if (!emailCheck.success) throw new Error("That isn't a valid email address.");
  const email = emailCheck.data;

  const password = await askHidden("Password (at least 10 characters): ");
  const problem = passwordProblem(password);
  if (problem) throw new Error(problem);
  if ((await askHidden("Password again: ")) !== password) throw new Error("The passwords don't match.");

  const db = new PrismaClient();
  try {
    const existing = await db.user.findUnique({ where: { email } });
    if (existing) {
      const answer = await ask(`${email} already exists (${existing.role}). Make it an owner and set this password? [y/N] `);
      if (answer.toLowerCase() !== "y") {
        console.log("Nothing changed.");
        return;
      }
    }
    const passwordHash = await hashPassword(password);
    const user = await db.user.upsert({
      where: { email },
      update: { name, passwordHash, role: "OWNER", active: true, failedLogins: 0, lockedUntil: null },
      create: { name, email, passwordHash, role: "OWNER" },
    });
    await db.auditLog.create({
      data: { userId: user.id, action: existing ? "user.reset_owner" : "user.create_owner", entityType: "User", entityId: user.id, summary: `Owner account ${existing ? "reset" : "created"} from the command line` },
    });
    console.log(`\n${existing ? "Updated" : "Created"} owner ${email}. Sign in at /dashboard/login.`);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "P2021") {
      throw new Error("The database has no tables yet. Run the migrations first (npm run db:deploy, or deploy on Vercel).");
    }
    throw error;
  } finally {
    await db.$disconnect();
  }
}

main()
  .catch((error: unknown) => {
    console.error(`\n${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  })
  .finally(() => rl.close());
