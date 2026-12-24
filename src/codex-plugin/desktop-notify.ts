/** Non-blocking native desktop notifications for AI Team human decision & delivery moments. */

import { spawn } from "node:child_process";

function sanitizeForShell(raw: string): string {
  return raw.replace(/[\r\n"'`$\\<>|;&]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
}

/**
 * Trigger a lightweight, best-effort OS desktop notification without ever blocking or throwing.
 * Automatically disabled under Vitest or when `AI_TEAM_NO_NOTIFY=1`.
 */
export function sendDesktopNotification(
  title: string,
  body: string,
  options?: { enabled?: boolean },
): void {
  if (options?.enabled === false) return;
  if (process.env.VITEST || process.env.AI_TEAM_NO_NOTIFY === "1") return;

  const safeTitle = sanitizeForShell(title) || "AI Team";
  const safeBody = sanitizeForShell(body) || "等待你的确认";

  try {
    let child: ReturnType<typeof spawn>;
    if (process.platform === "win32") {
      const psScript = [
        "Add-Type -AssemblyName System.Windows.Forms | Out-Null;",
        "Add-Type -AssemblyName System.Drawing | Out-Null;",
        "$n = New-Object System.Windows.Forms.NotifyIcon;",
        "$n.Icon = [System.Drawing.SystemIcons]::Information;",
        "$n.Visible = $true;",
        `$n.ShowBalloonTip(5000, '${safeTitle.replace(/'/g, "")}', '${safeBody.replace(/'/g, "")}', [System.Windows.Forms.ToolTipIcon]::Info);`,
        "Start-Sleep -Milliseconds 1200;",
        "$n.Dispose();",
      ].join(" ");
      child = spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", psScript], {
        shell: false,
        windowsHide: true,
        stdio: "ignore",
      });
      setTimeout(() => {
        if (!child.killed) child.kill();
      }, 4500).unref();
    } else if (process.platform === "darwin") {
      const script = `display notification "${safeBody}" with title "${safeTitle}"`;
      child = spawn("osascript", ["-e", script], { shell: false, stdio: "ignore" });
    } else {
      child = spawn("notify-send", [safeTitle, safeBody], { shell: false, stdio: "ignore" });
    }
    child.on("error", () => {
      // Prevent unhandled ENOENT error events on headless Linux/containers lacking notify-send.
    });
    child.unref();
  } catch {
    // Desktop notifications are strictly best-effort.
  }
}
