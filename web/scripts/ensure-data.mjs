import { existsSync, mkdirSync, rmSync } from "node:fs";
import { execSync } from "node:child_process";
import { join } from "node:path";

const REPO = "Saqlain-malhi1/student-dropout-risk-mining";
const REF = process.env.DATA_COMMIT_REF || "main";
const DATA_CHECK = join(process.cwd(), "src", "data", "live-model.json");

if (!existsSync(DATA_CHECK)) {
  console.log(`Syncing web/src from ${REPO}@${REF}...`);
  const tmpDir = join(process.cwd(), ".gh-sync");
  mkdirSync(tmpDir, { recursive: true });
  execSync(
    `curl -sSL "https://codeload.github.com/${REPO}/tar.gz/${REF}" | tar -xz --strip-components=1 -C "${tmpDir}"`,
    { stdio: "inherit" }
  );
  mkdirSync(join(process.cwd(), "src"), { recursive: true });
  execSync(`cp -r "${join(tmpDir, "web", "src")}/." "${join(process.cwd(), "src")}/"`, {
    stdio: "inherit",
  });
  rmSync(tmpDir, { recursive: true, force: true });
  console.log("Synced web/src successfully.");
}
