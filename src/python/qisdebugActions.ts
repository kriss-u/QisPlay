// The Debug menu's actions: each is a `qisdebug` command line that the console
// runs (bootstrap.py's _console_command), so the user sees the command it ran
// and can type it themselves next time.
import type { IconType } from "react-icons";
import { LuAppWindow, LuBookmarkPlus, LuGitCompareArrows, LuHistory, LuList, LuListChecks } from "react-icons/lu";

export const QISDEBUG = "qisdebug";

export interface DebugAction {
  id: string;
  title: string;
  icon: IconType;
  /** Whether it runs the open .py file (and so needs one). */
  needsEntry: boolean;
  /** The arguments after `qisdebug`, for the open file `entry`. */
  args(entry: string): string[];
}

export const DEBUG_ACTIONS: DebugAction[] = [
  {
    id: "qisdebug-gui",
    title: "Debug in window",
    icon: LuAppWindow,
    needsEntry: true,
    args: (entry) => ["run", "--gui", entry],
  },
  {
    id: "qisdebug-run",
    title: "Debug, findings only",
    icon: LuListChecks,
    needsEntry: true,
    args: (entry) => ["run", entry],
  },
  {
    id: "qisdebug-save-baseline",
    title: "Save run as baseline",
    icon: LuBookmarkPlus,
    needsEntry: true,
    args: (entry) => ["run", "--save-baseline", entry],
  },
  {
    id: "qisdebug-baseline",
    title: "Compare with baseline",
    icon: LuGitCompareArrows,
    needsEntry: true,
    args: (entry) => ["run", "--gui", "--baseline", entry],
  },
  {
    id: "qisdebug-show",
    title: "Open latest run",
    icon: LuHistory,
    needsEntry: false,
    args: () => ["show", "--gui"],
  },
  {
    id: "qisdebug-runs",
    title: "List runs",
    icon: LuList,
    needsEntry: false,
    args: () => ["runs"],
  },
];

/** `arg` as a shell word, quoted only when it has to be (the console splits with shlex). */
function shellWord(arg: string): string {
  return /^[\w@%+=:,./-]+$/.test(arg) ? arg : `'${arg.replaceAll("'", `'"'"'`)}'`;
}

/** The console line for `action` on the open file `entry`. */
export function debugCommand(action: DebugAction, entry: string): string {
  return [QISDEBUG, ...action.args(entry)].map(shellWord).join(" ");
}
