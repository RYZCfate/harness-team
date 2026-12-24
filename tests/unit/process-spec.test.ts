import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  discoverDshExecutable,
  resolvePortableSpawn,
  unwrapElectronCmdShim,
} from "../../src/domain/index.js";

describe("Cross-platform process-spec portability", () => {
  it("discovers dsh via explicit DSH_BIN env override across platforms", () => {
    const custom = "/opt/custom-dsh/bin/dsh";
    const found = discoverDshExecutable({
      platform: "linux",
      env: { DSH_BIN: custom, PATH: "" },
      execPath: "/usr/bin/node",
      existsSync: (p) => p === custom,
    });
    expect(found).toBe(custom);
  });

  it("auto-discovers dsh relative to process.execPath on any custom drive/folder", () => {
    const fakeExec = "D:\\CustomApps\\DeepSeek Harness\\DeepSeek Harness.exe";
    const expected = path.join(
      path.dirname(fakeExec),
      "resources",
      "runtime",
      "cli",
      "bin",
      "dsh.cmd",
    );
    const found = discoverDshExecutable({
      platform: "win32",
      env: { PATH: "" },
      execPath: fakeExec,
      existsSync: (p) => p === expected,
    });
    expect(found).toBe(expected);
  });

  it("returns null cleanly when no dsh executable exists anywhere", () => {
    const found = discoverDshExecutable({
      platform: "darwin",
      env: { PATH: "/usr/bin:/bin" },
      homeDir: "/Users/example",
      execPath: "/usr/local/bin/node",
      existsSync: () => false,
    });
    expect(found).toBeNull();
  });

  it("unwraps Windows DeepSeek Harness dsh.cmd directly to native executable with multi-line args", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "dsh-shim-"));
    try {
      const exePath = path.join(tmpRoot, "DeepSeek Harness.exe");
      const cmdDir = path.join(tmpRoot, "resources", "runtime", "cli", "bin");
      const cliJs = path.join(tmpRoot, "resources", "app.asar", "dsh", "cli.js");
      fs.mkdirSync(cmdDir, { recursive: true });
      fs.writeFileSync(exePath, "", "utf8");

      const cmdPath = path.join(cmdDir, "dsh.cmd");
      fs.writeFileSync(
        cmdPath,
        [
          "@echo off",
          "setlocal DisableDelayedExpansion",
          'set "ELECTRON_RUN_AS_NODE=1"',
          '"%~dp0..\\..\\..\\..\\DeepSeek Harness.exe" --expose-internals "%~dp0..\\..\\..\\app.asar\\dsh\\cli.js" %*',
          "exit /b %errorlevel%",
        ].join("\r\n"),
        "utf8",
      );

      const unwrapped = unwrapElectronCmdShim(cmdPath);
      expect(unwrapped).not.toBeNull();
      expect(unwrapped?.command).toBe(path.resolve(exePath));
      expect(unwrapped?.envOverlay).toEqual({ ELECTRON_RUN_AS_NODE: "1" });
      expect(unwrapped?.prefixArgs).toEqual(["--expose-internals", path.resolve(cliJs)]);

      const prompt = "Line 1\nLine 2 with \"quotes\" & pipes | ok";
      const spec = resolvePortableSpawn(cmdPath, ["--profile", "headless", prompt], {
        platform: "win32",
      });
      expect(spec.command).toBe(path.resolve(exePath));
      expect(spec.windowsVerbatimArguments).toBe(false);
      expect(spec.args.at(-1)).toBe(prompt);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("wraps generic Windows .cmd tools via cmd.exe /d /s /c with shell:false safety", () => {
    const spec = resolvePortableSpawn("pnpm.cmd", ["run", "test"], {
      platform: "win32",
      env: { ComSpec: "C:\\Windows\\System32\\cmd.exe" },
      existsSync: () => false,
    });
    expect(spec.command).toBe("C:\\Windows\\System32\\cmd.exe");
    expect(spec.windowsVerbatimArguments).toBe(true);
    expect(spec.args).toEqual(["/d", "/s", "/c", '"pnpm.cmd run test"']);
  });

  it("resolves bare Windows commands like npm to PATH .cmd shims and wraps safely", () => {
    const npmCmd = path.join("C:\\NodeJS", "npm.cmd");
    const spec = resolvePortableSpawn("npm", ["test"], {
      platform: "win32",
      env: { PATH: "C:\\NodeJS", ComSpec: "C:\\Windows\\System32\\cmd.exe" },
      existsSync: (p) => p === npmCmd,
    });
    expect(spec.command).toBe("C:\\Windows\\System32\\cmd.exe");
    expect(spec.windowsVerbatimArguments).toBe(true);
    expect(spec.args[3]).toContain("npm.cmd");
    expect(spec.args[3]).toContain("test");
  });

  it("leaves POSIX executables untouched", () => {
    const spec = resolvePortableSpawn("pnpm", ["test"], {
      platform: "linux",
      env: {},
    });
    expect(spec.command).toBe("pnpm");
    expect(spec.args).toEqual(["test"]);
    expect(spec.windowsVerbatimArguments).toBe(false);
    expect(spec.envOverlay).toEqual({});
  });
});
