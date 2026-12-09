import {
  Badge,
  Box,
  Button,
  Code,
  Dialog,
  Drawer,
  Flex,
  HStack,
  IconButton,
  Image,
  Menu,
  Popover,
  Portal,
  Spinner,
  Splitter,
  Tabs,
  Text,
  useBreakpointValue,
} from "@chakra-ui/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LuBug,
  LuChevronDown,
  LuDownload,
  LuCircleHelp,
  LuEllipsisVertical,
  LuMenu,
  LuMonitor,
  LuMoon,
  LuPackage,
  LuPlay,
  LuSettings,
  LuSignpost,
  LuSquare,
  LuSun,
  LuWandSparkles,
} from "react-icons/lu";
import { APP_NAME } from "./app/brand";
import { useColorMode, type ColorModeSetting } from "./app/colorMode";
import { useSettings } from "./app/settings";
import { FORMAT_KEYS, formatKeys, matches, PALETTE_KEYS } from "./app/shortcuts";
import { CommandPalette, type Command } from "./components/CommandPalette";
import type { EditorHandle } from "./components/CodeEditor";
import { ConsolePanel, type ConsoleHandle } from "./components/ConsolePanel";
import { PackagesPanel } from "./components/PackagesPanel";
import { EditorPane } from "./components/EditorPane";
import { FileExplorer, type Creating } from "./components/FileExplorer";
import { Logo } from "./components/Logo";
import { OutputTerminal, type OutputTerminalHandle } from "./components/OutputTerminal";
import { ProjectMenu } from "./components/ProjectMenu";
import { StorageNotice } from "./components/StorageNotice";
import { PyWindowDialog } from "./components/PyWindowDialog";
import { SettingsDialog } from "./components/SettingsDialog";
import { ShortcutsDialog } from "./components/ShortcutsDialog";
import { Walkthrough, type WalkthroughHandle } from "./components/Walkthrough";
import { showError, toaster } from "./components/toast";
import { useFileActions } from "./components/useFileActions";
import { EXAMPLES } from "./examples";
import { ENVIRONMENT_FILES, environmentYaml, requirementsTxt, type EnvironmentFile } from "./python/environment";
import { BLACK, OPTIONAL_PACKAGES } from "./python/optionalPackages";
import { DEBUG_ACTIONS, debugCommand, QISDEBUG, type DebugAction } from "./python/qisdebugActions";
import type { ProjectFiles } from "./python/protocol";
import { usePython, type OutputSink, type RunResult } from "./python/usePython";
import { isPython } from "./workspace/paths";
import { useWorkspace } from "./workspace/useWorkspace";
import { exportProject, importProject, openTemplate } from "./components/projectArchiveActions";
import { TemplateGallery, type GalleryFilter } from "./components/TemplateGallery";
import { TemplateUpdateNotice } from "./components/TemplateUpdateNotice";
import { availableUpdate, setOverrideRef } from "./templates/catalog";
import { useCatalog } from "./templates/useCatalog";
import { dismissTemplateUpdate, writeFile } from "./workspace/workspace";

const STATE_COLOR = { loading: "yellow", ready: "green", running: "blue", error: "red" } as const;
const DEFAULT_SIZES = [18, 46, 36];
/** Editor/output split when the explorer is a drawer (tablet: side by side, phone: stacked). */
const COMPACT_SIZES = [58, 42];
const THEME_ICONS: Record<ColorModeSetting, React.ReactNode> = {
  light: <LuSun />,
  dark: <LuMoon />,
  system: <LuMonitor />,
};

/**
 * Links like ?collection=<id> or ?template=<id> open the template gallery;
 * ?templates=<ref> previews the templates repo at a commit or branch. The
 * parameters are removed from the address bar once read.
 */
function galleryFromUrl(): GalleryFilter | null {
  const params = new URLSearchParams(location.search);
  const ref = params.get("templates");
  const collection = params.get("collection");
  const template = params.get("template");
  if (!ref && !collection && !template) return null;
  if (ref) setOverrideRef(ref);
  for (const key of ["templates", "collection", "template"]) params.delete(key);
  const query = params.size ? `?${params}` : "";
  history.replaceState(history.state, "", `${location.pathname}${query}${location.hash}`);
  return { collection, template };
}
// Read once at startup (a useState initializer runs twice under StrictMode).
const INITIAL_GALLERY = galleryFromUrl();

export default function App() {
  const ws = useWorkspace();
  const fileActions = useFileActions(ws);
  const { setting: themeSetting, setColorMode } = useColorMode();
  const settings = useSettings();
  const output = useRef<OutputTerminalHandle>(null);
  const console_ = useRef<ConsoleHandle>(null);
  const editor = useRef<EditorHandle>(null);
  const walkthrough = useRef<WalkthroughHandle>(null);
  const sink = useMemo<OutputSink>(
    () => ({
      write: (text, stream, target) =>
        target === "console" ? console_.current?.write(text, stream) : output.current?.write(text, stream),
    }),
    [],
  );
  const py = usePython(sink, settings.extraPackages);
  const [panelTab, setPanelTab] = useState("output");
  const [sizes, setSizes] = useState(DEFAULT_SIZES);
  const [compactSizes, setCompactSizes] = useState(COMPACT_SIZES);
  // Below lg the explorer becomes a drawer; below md the editor and output stack vertically.
  const compact = useBreakpointValue({ base: true, lg: false }, { ssr: false }) ?? false;
  const stacked = useBreakpointValue({ base: true, md: false }, { ssr: false }) ?? false;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [creating, setCreating] = useState<Creating | null>(null);
  const [showPackages, setShowPackages] = useState(false);
  const [packagesOpen, setPackagesOpen] = useState(false);
  const lastSizes = useRef(DEFAULT_SIZES);
  const [palette, setPalette] = useState<"files" | "commands" | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [gallery, setGallery] = useState<GalleryFilter | null>(INITIAL_GALLERY);
  // Fetch the catalog for the gallery, or to tell this project's template has an update.
  const templates = useCatalog(gallery !== null || !!ws.project?.template);
  const templateUpdate = availableUpdate(templates.catalog, ws.project?.template);

  const openGallery = useCallback(
    (filter: GalleryFilter = {}) => {
      setGallery(filter);
      templates.load();
    },
    [templates],
  );


  const entry = ws.active && isPython(ws.active) ? ws.active : null;
  const canRun = py.state === "ready" && entry !== null;

  /** The project as the worker needs it, including unsaved editor buffers. */
  const snapshot = useCallback((): ProjectFiles => {
    const files: ProjectFiles = { files: {}, dirs: [] };
    for (const f of ws.files) {
      if (f.kind === "dir") files.dirs.push(f.path);
      else files.files[f.path] = ws.contentOf(f);
    }
    return files;
  }, [ws]);

  /** Keep what code wrote (e.g. results.csv, plot.png) in the project. */
  const keepChangedFiles = useCallback(
    async (result: RunResult | null, report: (msg: string) => void) => {
      const project = ws.project;
      if (!result || !project) return;
      const changed = Object.keys(result.changed);
      for (const path of changed) {
        try {
          await writeFile(project.id, path, result.changed[path]);
        } catch (err) {
          showError(err);
        }
      }
      if (changed.length) {
        ws.applyExternalChanges(result.changed);
        report(`[saved to project: ${changed.join(", ")}]\n`);
      }
    },
    [ws],
  );

  const showPanel = useCallback(() => {
    setSizes((s) => (s[2] > 0 ? s : [s[0], Math.max(25, s[1] - (lastSizes.current[2] || 36)), lastSizes.current[2] || 36]));
    setCompactSizes((s) => (s[1] > 0 ? s : COMPACT_SIZES));
  }, []);

  /** Adds or removes an optional package from the Packages panel; adding installs it now. */
  const { setExtraPackage } = settings;
  const { installTool } = py;
  const changeTool = useCallback(
    (id: string, on: boolean) => {
      setExtraPackage(id, on);
      if (on) installTool(id);
    },
    [setExtraPackage, installTool],
  );

  /** The packages for requirements.txt / environment.yaml: the basics plus what's added (removed ones may still be loaded). */
  const environmentPackages = () => {
    const removed = new Set(OPTIONAL_PACKAGES.map((p) => p.id).filter((id) => !settings.extraPackages.includes(id)));
    return Object.fromEntries(Object.entries(py.packages).filter(([name]) => !removed.has(name)));
  };

  const writeEnvironmentFile = async (file: EnvironmentFile, open: boolean) => {
    const project = ws.project;
    if (!project) return;
    const packages = environmentPackages();
    const content = file === "requirements.txt" ? requirementsTxt(packages) : environmentYaml(packages, project.name);
    await writeFile(project.id, file, content);
    ws.applyExternalChanges({ [file]: content });
    if (open) ws.openFile(file);
  };

  // Everything about formatting shows only while the Black package is added.
  const canFormat = settings.extraPackages.includes(BLACK);
  // The Debug menu shows once qisdebug is added, and works once it has installed.
  const canDebug = settings.extraPackages.includes(QISDEBUG);
  const debugInstalled = py.tools[QISDEBUG]?.state === "installed";

  /**
   * Formats the open Python file with Black. `auto` is a save or run that asked
   * for it: those skip quietly instead of reporting problems (a syntax error
   * shows when the code runs anyway).
   */
  const formatActive = useCallback(
    async (auto = false) => {
      const file = entry ? ws.fileMap.get(entry) : undefined;
      if (!canFormat) return;
      if (!file || !editor.current) {
        if (!auto) toaster.create({ type: "info", title: "Open a .py file to format it" });
        return;
      }
      if (py.state !== "ready") {
        if (!auto) toaster.create({ type: "info", title: py.state === "running" ? "Wait for your code to finish" : "Python is still starting" });
        return;
      }
      const before = ws.contentOf(file);
      if (typeof before !== "string") return;
      const result = await py.format(before, settings.lineLength);
      if (!result.ok) {
        if (!auto) toaster.create({ type: "error", title: result.error });
      } else if (result.code !== before && !editor.current?.replaceText(before, result.code) && !auto) {
        toaster.create({ type: "info", title: "The file changed while formatting. Try again." });
      }
    },
    [canFormat, entry, ws, settings.lineLength, py],
  );

  /** Whether each environment file is in the project and matches the packages now. */
  const environmentFiles = (): Record<EnvironmentFile, "missing" | "current" | "stale"> => {
    const packages = environmentPackages();
    const status = (file: EnvironmentFile) => {
      const entry = ws.fileMap.get(file);
      if (!entry) return "missing";
      const expected = file === "requirements.txt" ? requirementsTxt(packages) : environmentYaml(packages, ws.project?.name ?? "");
      return ws.contentOf(entry) === expected ? "current" : "stale";
    };
    return { "requirements.txt": status("requirements.txt"), "environment.yaml": status("environment.yaml") };
  };

  /** Adds requirements.txt or environment.yaml to the project, or brings it up to date. */
  const addEnvironmentFile = async (file: EnvironmentFile) => {
    const existed = ws.fileMap.has(file);
    try {
      await writeEnvironmentFile(file, !existed);
      if (!existed) {
        setShowPackages(false);
        setPackagesOpen(false);
      }
      toaster.create({ type: "success", title: `${existed ? "Updated" : "Added"} ${file}`, duration: 2000 });
    } catch (err) {
      showError(err);
    }
  };

  // When the packages change and a saved environment file no longer matches, offer to update it.
  const packagesKey = JSON.stringify(environmentPackages());
  const packagesSeen = useRef<string | null>(null);
  const offerUpdate = useRef<() => void>(() => {});
  useEffect(() => {
    offerUpdate.current = () => {
      const stale = ENVIRONMENT_FILES.filter((f) => environmentFiles()[f] === "stale");
      if (!stale.length) return;
      toaster.create({
        id: "environment-update",
        type: "info",
        title: "Your packages changed",
        description: `Update ${stale.join(" and ")}?`,
        duration: 15000,
        action: { label: "Update", onClick: () => stale.forEach((f) => void addEnvironmentFile(f)) },
      });
    };
  });
  useEffect(() => {
    if (py.state !== "ready") return;
    const previous = packagesSeen.current;
    packagesSeen.current = packagesKey;
    if (previous === null || previous === packagesKey) return; // first sight, or only the run state changed
    const timer = setTimeout(() => offerUpdate.current(), 1500); // batch installs into one prompt
    return () => clearTimeout(timer);
  }, [packagesKey, py.state]);

  const onRun = useCallback(async () => {
    if (!ws.project || py.state !== "ready") return;
    if (!entry) {
      toaster.create({ type: "info", title: "Open a .py file to run it" });
      return;
    }
    if (settings.formatOnRun) await formatActive(true);
    await ws.flush();
    showPanel();
    setPanelTab("output");
    output.current?.clear();
    output.current?.write(`$ python ${entry}\n`, "info");
    await new Promise(requestAnimationFrame); // let the panel show, so its width is real
    const result = await py.run(entry, snapshot(), output.current?.columns() ?? 80);
    // Show the plots after a successful run; on failure stay on the traceback.
    if (result?.ok && result.figures > 0) setPanelTab("figures");
    await keepChangedFiles(result, (m) => output.current?.write(m, "info"));
  }, [ws, py, entry, snapshot, keepChangedFiles, showPanel, settings.formatOnRun, formatActive]);

  const runInConsole = useCallback(
    async (source: string) => {
      const result = await py.runConsole(source, snapshot(), console_.current?.columns() ?? 80);
      await keepChangedFiles(result, (m) => console_.current?.write(m, "info"));
    },
    [py, snapshot, keepChangedFiles],
  );

  /** Shift+Enter in the editor: run the selection in the console, like VS Code. */
  const sendToConsole = useCallback(
    (code: string) => {
      if (py.state !== "ready") return;
      showPanel();
      setPanelTab("console");
      void console_.current?.submit(code);
    },
    [py.state, showPanel],
  );

  /** Runs a Debug menu action: its `qisdebug` command line, in the console. */
  const runDebug = useCallback(
    async (action: DebugAction) => {
      if (py.state !== "ready" || !debugInstalled) return;
      if (action.needsEntry && !entry) {
        toaster.create({ type: "info", title: "Open a .py file to debug it" });
        return;
      }
      if (action.needsEntry && settings.formatOnRun) await formatActive(true);
      await ws.flush();
      sendToConsole(debugCommand(action, entry ?? ""));
    },
    [py.state, debugInstalled, entry, settings.formatOnRun, formatActive, ws, sendToConsole],
  );

  /** Clears whichever panel tab is showing. */
  const clearPanel = () => {
    if (panelTab === "console") console_.current?.clear();
    else if (panelTab === "figures") py.setFigures([]);
    else output.current?.clear();
  };

  const toggle = useCallback((index: 0 | 2) => {
    if (compact) {
      if (index === 0) setDrawerOpen((o) => !o);
      else setCompactSizes((s) => (s[1] > 0 ? [100, 0] : COMPACT_SIZES));
      return;
    }
    setSizes((s) => {
      const next = [...s];
      if (s[index] > 0) {
        lastSizes.current = s;
        next[1] += s[index];
        next[index] = 0;
      } else {
        const restore = lastSizes.current[index] || DEFAULT_SIZES[index];
        next[index] = restore;
        next[1] = Math.max(25, next[1] - restore);
      }
      return next;
    });
  }, [compact]);

  /** Starts an inline new file/folder in the explorer, showing the explorer first. */
  const startCreate = useCallback(
    (parent: string | null, kind: "file" | "dir") => {
      if (compact) setDrawerOpen(true);
      else setSizes((s) => (s[0] > 0 ? s : [lastSizes.current[0] || DEFAULT_SIZES[0], Math.max(25, s[1] - (lastSizes.current[0] || DEFAULT_SIZES[0])), s[2]]));
      setCreating({ parent, kind });
    },
    [compact],
  );
  const explorerProps = { creating, onCreate: startCreate, onEndCreate: () => setCreating(null) };

  const cycleTab = useCallback(
    (dir: 1 | -1) => {
      if (!ws.tabs.length) return;
      const i = ws.active ? ws.tabs.indexOf(ws.active) : -1;
      ws.setActive(ws.tabs[(i + dir + ws.tabs.length) % ws.tabs.length]);
    },
    [ws],
  );

  // One list drives the global shortcuts, the command palette and the help dialog.
  const commands: (Command & { alsoKeys?: string[] })[] = [
    { id: "run", title: "Run Python file", keys: "Mod+Enter", alsoKeys: ["F5"], run: () => void onRun() },
    { id: "stop", title: "Stop running code", keys: "Shift+F5", run: py.stop, enabled: py.state === "running" },
    {
      id: "save",
      title: "Save",
      keys: "Mod+s",
      run: () =>
        void (async () => {
          if (settings.formatOnSave) await formatActive(true);
          await ws.flush();
          toaster.create({ type: "success", title: "Saved", duration: 1200 });
        })(),
    },
    {
      id: "format",
      title: "Format document",
      keys: FORMAT_KEYS,
      enabled: canFormat && entry !== null,
      run: () => void formatActive(),
    },
    ...DEBUG_ACTIONS.map((action) => ({
      id: action.id,
      title: `QisDebug: ${action.title}`,
      enabled: canDebug && debugInstalled && py.state === "ready" && (!action.needsEntry || entry !== null),
      run: () => void runDebug(action),
    })),
    { id: "quick-open", title: "Go to file…", keys: "Mod+p", run: () => setPalette("files") },
    {
      id: "palette",
      title: "Show all commands",
      keys: PALETTE_KEYS,
      alsoKeys: ["F1", "Mod+Shift+p"],
      run: () => setPalette("commands"),
    },
    { id: "undo", title: "Undo", keys: "Mod+z", editorOnly: true, run: () => editor.current?.undo() },
    {
      id: "redo",
      title: "Redo",
      keys: { mac: "Mod+Shift+z", other: "Ctrl+y" },
      editorOnly: true,
      run: () => editor.current?.redo(),
    },
    { id: "sidebar", title: "Toggle file explorer", keys: "Mod+b", run: () => toggle(0) },
    { id: "panel", title: "Toggle output panel", keys: "Mod+j", run: () => toggle(2) },
    {
      id: "console",
      title: "Focus Python console",
      keys: "Ctrl+`",
      run: () => {
        showPanel();
        setPanelTab("console");
        setTimeout(() => console_.current?.focus(), 50);
      },
    },
    { id: "new-file", title: "New file…", keys: "Alt+n", run: () => void startCreate(null, "file") },
    { id: "new-folder", title: "New folder…", keys: "Alt+Shift+n", run: () => void startCreate(null, "dir") },
    { id: "templates", title: "New project from template…", run: () => openGallery() },
    ...EXAMPLES.map((ex, i) => ({
      id: `example-${i}`,
      title: `Add example: ${ex.name}`,
      run: () => void fileActions.addExample(i),
    })),
    { id: "close-tab", title: "Close editor tab", keys: "Alt+w", run: () => ws.active && ws.closeTab(ws.active) },
    {
      id: "next-tab",
      title: "Next editor tab",
      // Ctrl+PgDn / ⌘⌥→ switch browser tabs and can't be intercepted by pages.
      keys: { mac: "Ctrl+Alt+ArrowRight", other: "Alt+PageDown" },
      run: () => cycleTab(1),
    },
    {
      id: "prev-tab",
      title: "Previous editor tab",
      keys: { mac: "Ctrl+Alt+ArrowLeft", other: "Alt+PageUp" },
      run: () => cycleTab(-1),
    },
    {
      id: "clear",
      title: "Clear output / console / figures",
      keys: "Mod+l",
      run: clearPanel,
    },
    { id: "zip", title: "Download project as .zip", run: () => void exportProject(ws) },
    { id: "import", title: "Open project from .zip…", run: () => void importProject(ws) },
    { id: "settings", title: "Settings", keys: "Mod+,", run: () => setShowSettings(true) },
    // VS Code's window zoom. Overrides browser zoom so the editor and terminals scale too.
    {
      id: "zoom-in",
      title: "View: Zoom in",
      keys: "Mod+=",
      alsoKeys: ["Mod+Shift+=", "Mod+NumpadAdd"],
      run: () => settings.zoomBy(1),
    },
    { id: "zoom-out", title: "View: Zoom out", keys: "Mod+-", alsoKeys: ["Mod+NumpadSubtract"], run: () => settings.zoomBy(-1) },
    { id: "zoom-reset", title: "View: Reset zoom", keys: "Mod+0", alsoKeys: ["Mod+Numpad0"], run: () => settings.reset("zoom") },
    { id: "theme-light", title: "Theme: Light", run: () => setColorMode("light") },
    { id: "theme-dark", title: "Theme: Dark", run: () => setColorMode("dark") },
    { id: "theme-system", title: "Theme: Match system", run: () => setColorMode("system") },
    { id: "shortcuts", title: "Keyboard shortcuts", run: () => setShowShortcuts(true) },
    { id: "walkthrough", title: "Start walkthrough", run: () => walkthrough.current?.start() },
  ];
  const commandsRef = useRef(commands);
  useEffect(() => {
    commandsRef.current = commands;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return; // already handled (e.g. by the editor)
      for (const c of commandsRef.current) {
        if (c.enabled === false || c.editorOnly) continue;
        if ((c.keys && matches(c.keys, e)) || c.alsoKeys?.some((k) => matches(k, e))) {
          e.preventDefault();
          c.run();
          return;
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Mirror the project into Python's filesystem shortly after edits, so
  // autocomplete (and auto-import) sees other files' latest code.
  const { syncProject } = py;
  useEffect(() => {
    if (py.state !== "ready" || !ws.loaded) return;
    const timer = setTimeout(() => syncProject(snapshot()), 800);
    return () => clearTimeout(timer);
  }, [ws.files, ws.loaded, py.state, syncProject, snapshot]);

  useEffect(() => {
    document.title = ws.project ? `${ws.project.name} — ${APP_NAME}` : APP_NAME;
  }, [ws.project]);

  const busy = py.state === "loading" || py.state === "running";
  const packagesList = (
    <PackagesPanel
      py={py}
      added={settings.extraPackages}
      onChange={changeTool}
      onAddFile={(file) => void addEnvironmentFile(file)}
      files={ws.project ? environmentFiles() : null}
    />
  );

  const editorPane = (
    <EditorPane
      ref={editor}
      ws={ws}
      onRun={() => void onRun()}
      onRunSelection={sendToConsole}
      onCommandPalette={() => setPalette("commands")}
      onFormat={canFormat ? () => void formatActive() : undefined}
      complete={py.complete}
    />
  );
  const outputPane = (
    <Flex direction="column" h="100%" minW="0">
      <Tabs.Root
        value={panelTab}
        onValueChange={(e) => setPanelTab(e.value)}
        size="sm"
        variant="line"
        display="flex"
        flexDirection="column"
        flex="1"
        minH="0"
      >
        <Tabs.List h="9" flexShrink={0} bg="bg.subtle" px="2">
          <Tabs.Trigger value="output">Output</Tabs.Trigger>
          <Tabs.Trigger value="console">Console</Tabs.Trigger>
          <Tabs.Trigger value="figures">
            Figures
            {py.figures.length > 0 && (
              <Badge size="xs" variant="solid" colorPalette="blue" ms="1" rounded="full">
                {py.figures.length}
              </Badge>
            )}
          </Tabs.Trigger>
          <Button size="2xs" variant="ghost" ms="auto" alignSelf="center" onClick={clearPanel}>
            Clear
          </Button>
        </Tabs.List>
        {/* Both stay mounted so terminals keep their scrollback. */}
        <Tabs.Content value="output" flex="1" minH="0" p="0" _hidden={{ display: "none" }}>
          <OutputTerminal ref={output} label="Program output" />
        </Tabs.Content>
        <Tabs.Content value="figures" flex="1" minH="0" p="0" overflow="auto" _hidden={{ display: "none" }}>
          {py.figures.length === 0 ? (
            <Text p="4" fontSize="sm" color="fg.muted">
              Plots from <Code>plt.show()</Code> or <Code>qc.draw("mpl")</Code> appear here.
            </Text>
          ) : (
            <Flex direction="column" gap="3" p="3">
              {py.figures.map((png, i) => (
                <Box key={i} position="relative" bg="white" rounded="md" borderWidth="1px" p="2">
                  <Image src={`data:image/png;base64,${png}`} alt={`Figure ${i + 1}`} maxW="100%" mx="auto" />
                  <IconButton
                    asChild
                    size="2xs"
                    variant="subtle"
                    position="absolute"
                    top="2"
                    right="2"
                    aria-label={`Download figure ${i + 1}`}
                    title="Download PNG"
                  >
                    <a href={`data:image/png;base64,${png}`} download={`figure-${i + 1}.png`}>
                      <LuDownload />
                    </a>
                  </IconButton>
                </Box>
              ))}
            </Flex>
          )}
        </Tabs.Content>
        <Tabs.Content value="console" flex="1" minH="0" p="0" _hidden={{ display: "none" }}>
          <ConsolePanel
            ref={console_}
            ready={py.state === "ready" || py.state === "running"}
            busy={py.state === "running"}
            execute={runInConsole}
            isComplete={py.isComplete}
            onReset={py.resetConsole}
          />
        </Tabs.Content>
      </Tabs.Root>
    </Flex>
  );

  return (
    <Flex direction="column" h="100dvh" bg="bg" color="fg">
      <Flex as="header" align="center" gap={{ base: "1.5", md: "2", lg: "3" }} px={{ base: "2", md: "3" }} py="2" borderBottomWidth="1px" bg="bg.titlebar">
        {compact && (
          <IconButton size="sm" variant="ghost" aria-label="Show files" title="Files" data-tour="files" onClick={() => setDrawerOpen(true)}>
            <LuMenu />
          </IconButton>
        )}
        <HStack gap="2" flexShrink={0}>
          <Logo size={26} />
          <Text fontWeight="bold" fontSize="lg" letterSpacing="tight" hideBelow="lg">
            {APP_NAME}
          </Text>
        </HStack>
        <ProjectMenu ws={ws} onTemplates={() => openGallery()} />
        {/* On phones the header has no room for it: it is in the More menu there. */}
        <Button
          size="sm"
          variant="outline"
          hideBelow="md"
          onClick={() => void exportProject(ws)}
          disabled={!ws.project}
          title="Download project as .zip"
          aria-label="Download project as .zip"
        >
          <LuDownload />
          <Box as="span" hideBelow="xl">
            Download .zip
          </Box>
        </Button>
        {ws.project && templateUpdate && templates.catalog && (
          <TemplateUpdateNotice
            project={ws.project}
            update={templateUpdate}
            onOpenFresh={() => openTemplate(ws, templates.catalog!, templateUpdate)}
            onDismiss={() => void dismissTemplateUpdate(ws.project!.id, templateUpdate.version)}
          />
        )}

        <HStack gap="2" data-tour="run">
          <Button
            size="sm"
            colorPalette="green"
            onClick={() => void onRun()}
            disabled={!canRun}
            title={entry ? `Run ${entry} (${formatKeys("Mod+Enter")} or F5)` : "Open a .py file to run it"}
          >
            {stacked && busy ? <Spinner size="xs" /> : <LuPlay />} Run
            {entry && (
              <Box as="span" hideBelow="xl">
                {entry.split("/").pop()}
              </Box>
            )}
          </Button>
          <Button
            size="sm"
            colorPalette="red"
            variant="outline"
            onClick={py.stop}
            disabled={py.state !== "running"}
            title={`Stop (${formatKeys("Shift+F5")})`}
            aria-label="Stop"
          >
            <LuSquare />
            <Box as="span" hideBelow="xl">
              Stop
            </Box>
          </Button>
          {canDebug && !stacked && (
            <Menu.Root
              positioning={{ placement: "bottom-start" }}
              onSelect={({ value }) => {
                const action = DEBUG_ACTIONS.find((a) => a.id === value);
                if (action) void runDebug(action);
              }}
            >
              <Menu.Trigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={py.state !== "ready" || !debugInstalled}
                  title={debugInstalled ? "Debug with QisDebug" : "QisDebug is still installing"}
                  aria-label="Debug with QisDebug"
                  data-tour="qisdebug"
                >
                  <LuBug />
                  <Box as="span" hideBelow="xl">
                    Debug
                  </Box>
                  <LuChevronDown />
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content minW="17rem">
                    <Menu.ItemGroup>
                      <Menu.ItemGroupLabel>Runs in the console</Menu.ItemGroupLabel>
                      {DEBUG_ACTIONS.map((action) => (
                        <Menu.Item key={action.id} value={action.id} disabled={action.needsEntry && !entry}>
                          <action.icon />
                          <Box>
                            <Text>{action.title}</Text>
                            <Code size="sm" variant="plain" color="fg.muted" px="0">
                              {debugCommand(action, entry ?? "<file>.py")}
                            </Code>
                          </Box>
                        </Menu.Item>
                      ))}
                    </Menu.ItemGroup>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          )}
        </HStack>
        {canFormat && (
          <HStack gap="2" hideBelow="md">
            <IconButton
              size="sm"
              variant="outline"
              onClick={() => void formatActive()}
              disabled={!entry || py.state === "loading"}
              title={`Format document (${formatKeys(FORMAT_KEYS)})`}
              aria-label="Format document"
            >
              <LuWandSparkles />
            </IconButton>
          </HStack>
        )}

        {/* Phones: one overflow menu instead of the icon cluster. */}
        <Menu.Root
          positioning={{ placement: "bottom-end" }}
          onSelect={({ value }) => {
            if (value === "packages") setShowPackages(true);
            else if (value === "shortcuts") setShowShortcuts(true);
            else if (value === "settings") setShowSettings(true);
            else if (value === "format") void formatActive();
            else if (value === "walkthrough") walkthrough.current?.start();
            else if (value === "download") void exportProject(ws);
            else {
              const action = DEBUG_ACTIONS.find((a) => a.id === value);
              if (action) void runDebug(action);
            }
          }}
        >
          <Menu.Trigger asChild>
            <IconButton size="sm" variant="ghost" ms="auto" hideFrom="md" aria-label="More" data-tour="more">
              <LuEllipsisVertical />
            </IconButton>
          </Menu.Trigger>
          <Portal>
            <Menu.Positioner>
              <Menu.Content minW="14rem">
                <Menu.ItemGroup>
                  <Menu.ItemGroupLabel>Theme</Menu.ItemGroupLabel>
                  <Menu.RadioItemGroup
                    value={themeSetting}
                    onValueChange={(e) => setColorMode(e.value as ColorModeSetting)}
                  >
                    <Menu.RadioItem value="light">
                      <LuSun /> Light
                      <Menu.ItemIndicator />
                    </Menu.RadioItem>
                    <Menu.RadioItem value="dark">
                      <LuMoon /> Dark
                      <Menu.ItemIndicator />
                    </Menu.RadioItem>
                    <Menu.RadioItem value="system">
                      <LuMonitor /> Match system
                      <Menu.ItemIndicator />
                    </Menu.RadioItem>
                  </Menu.RadioItemGroup>
                </Menu.ItemGroup>
                <Menu.Separator />
                {canDebug && (
                  <>
                    <Menu.ItemGroup>
                      <Menu.ItemGroupLabel>Debug with QisDebug</Menu.ItemGroupLabel>
                      {DEBUG_ACTIONS.map((action) => (
                        <Menu.Item
                          key={action.id}
                          value={action.id}
                          disabled={py.state !== "ready" || !debugInstalled || (action.needsEntry && !entry)}
                        >
                          <action.icon /> {action.title}
                        </Menu.Item>
                      ))}
                    </Menu.ItemGroup>
                    <Menu.Separator />
                  </>
                )}
                {canFormat && (
                  <Menu.Item value="format" disabled={!entry || py.state === "loading"}>
                    <LuWandSparkles /> Format document
                  </Menu.Item>
                )}
                <Menu.Item value="download" disabled={!ws.project}>
                  <LuDownload /> Download project as .zip
                </Menu.Item>
                <Menu.Item value="packages" disabled={py.state === "loading"}>
                  <LuPackage /> Installed packages
                </Menu.Item>
                <Menu.Item value="settings">
                  <LuSettings /> Settings
                </Menu.Item>
                <Menu.Item value="shortcuts">
                  <LuCircleHelp /> Keyboard shortcuts
                </Menu.Item>
                <Menu.Item value="walkthrough">
                  <LuSignpost /> Start walkthrough
                </Menu.Item>
              </Menu.Content>
            </Menu.Positioner>
          </Portal>
        </Menu.Root>

        <HStack ms="auto" gap="1" hideBelow="md">
          {(py.state === "loading" || py.state === "running") && <Spinner size="xs" me="1" />}
          {py.state === "loading" && (
            <Text fontSize="sm" color="fg.muted" maxW={{ base: "80px", lg: "200px", xl: "320px" }} truncate me="2">
              {py.status}
            </Text>
          )}
          <Popover.Root positioning={{ placement: "bottom-end" }} open={packagesOpen} onOpenChange={(e) => setPackagesOpen(e.open)}>
            <Popover.Trigger asChild>
              <Button size="xs" variant="ghost" disabled={py.state === "loading"} aria-label="Packages" data-tour="packages">
                <LuPackage />
                <Box as="span" hideBelow="xl">
                  Packages
                </Box>
              </Button>
            </Popover.Trigger>
            <Portal>
              <Popover.Positioner>
                <Popover.Content width="md">
                  <Popover.Arrow />
                  <Popover.Body>
                    {packagesList}
                  </Popover.Body>
                </Popover.Content>
              </Popover.Positioner>
            </Portal>
          </Popover.Root>

          <Menu.Root onSelect={({ value }) => setColorMode(value as ColorModeSetting)}>
            <Menu.Trigger asChild>
              <IconButton size="xs" variant="ghost" aria-label="Color theme" title="Color theme" data-tour="theme">
                {THEME_ICONS[themeSetting]}
              </IconButton>
            </Menu.Trigger>
            <Portal>
              <Menu.Positioner>
                <Menu.Content>
                  <Menu.RadioItemGroup value={themeSetting}>
                    <Menu.RadioItem value="light">
                      <LuSun /> Light
                      <Menu.ItemIndicator />
                    </Menu.RadioItem>
                    <Menu.RadioItem value="dark">
                      <LuMoon /> Dark
                      <Menu.ItemIndicator />
                    </Menu.RadioItem>
                    <Menu.RadioItem value="system">
                      <LuMonitor /> Match system
                      <Menu.ItemIndicator />
                    </Menu.RadioItem>
                  </Menu.RadioItemGroup>
                </Menu.Content>
              </Menu.Positioner>
            </Portal>
          </Menu.Root>

          <IconButton
            size="xs"
            variant="ghost"
            aria-label="Settings"
            data-tour="settings"
            title={`Settings (${formatKeys("Mod+,")})`}
            onClick={() => setShowSettings(true)}
          >
            <LuSettings />
          </IconButton>
          <IconButton
            size="xs"
            variant="ghost"
            aria-label="Keyboard shortcuts"
            data-tour="help"
            hideBelow="md"
            title={`Keyboard shortcuts · all commands: ${formatKeys(PALETTE_KEYS)}`}
            onClick={() => setShowShortcuts(true)}
          >
            <LuCircleHelp />
          </IconButton>
          <Badge colorPalette={STATE_COLOR[py.state]} variant="solid" ms="1" data-tour="status">
            {py.state}
          </Badge>
        </HStack>
      </Flex>

      {compact ? (
        <Splitter.Root
          key={stacked ? "stacked" : "side"}
          flex="1"
          minH="0"
          orientation={stacked ? "vertical" : "horizontal"}
          panels={[
            { id: "editor", minSize: 15 },
            { id: "output", minSize: 12, collapsible: true, collapsedSize: 0 },
          ]}
          size={compactSizes}
          onResize={(d) => setCompactSizes(d.size)}
          borderWidth="0"
        >
          {/* Each pane scrolls on its own; drag the divider to resize. */}
          <Splitter.Panel id="editor" data-tour="editor" minH="0">
            {editorPane}
          </Splitter.Panel>
          <Splitter.ResizeTrigger id="editor:output" aria-label="Resize editor and output" />
          <Splitter.Panel id="output" data-tour="panel" minH="0">
            {outputPane}
          </Splitter.Panel>
        </Splitter.Root>
      ) : (
        <Splitter.Root
          flex="1"
          minH="0"
          panels={[
            { id: "files", minSize: 10, collapsible: true, collapsedSize: 0 },
            { id: "editor", minSize: 25 },
            { id: "output", minSize: 18, collapsible: true, collapsedSize: 0 },
          ]}
          size={sizes}
          onResize={(d) => setSizes(d.size)}
          borderWidth="0"
        >
          <Splitter.Panel id="files" data-tour="explorer">
            <FileExplorer ws={ws} {...explorerProps} />
          </Splitter.Panel>
          <Splitter.ResizeTrigger id="files:editor" aria-label="Resize file explorer" />
          <Splitter.Panel id="editor" data-tour="editor">
            {editorPane}
          </Splitter.Panel>
          <Splitter.ResizeTrigger id="editor:output" aria-label="Resize output panel" />
          <Splitter.Panel id="output" data-tour="panel">
            {outputPane}
          </Splitter.Panel>
        </Splitter.Root>
      )}

      {compact && (
        <Drawer.Root open={drawerOpen} onOpenChange={(e) => { setDrawerOpen(e.open); if (!e.open) setCreating(null); }} placement="start" size="xs">
          <Portal>
            <Drawer.Backdrop />
            <Drawer.Positioner>
              <Drawer.Content>
                <Drawer.Title srOnly>Files</Drawer.Title>
                <Drawer.Body p="0" display="flex" flexDirection="column">
                  <FileExplorer ws={ws} {...explorerProps} onOpenFile={() => setDrawerOpen(false)} />
                </Drawer.Body>
              </Drawer.Content>
            </Drawer.Positioner>
          </Portal>
        </Drawer.Root>
      )}

      <Flex
        as="footer"
        align="center"
        gap="3"
        h="6"
        px="3"
        flexShrink={0}
        bg="bg.statusbar"
        color="fg.statusbar"
        fontSize="xs"
      >
        <Text truncate hideBelow="md">
          {py.packages.python ? `Python ${py.packages.python}` : py.status}
          {ws.project ? ` · ${ws.project.name}` : ""}
        </Text>
        <StorageNotice ws={ws} />
        <Text flexShrink={0}>
          Made with{" "}
          <Box as="span" role="img" aria-label="love">
            ❤️
          </Box>{" "}
          by Krishna Upadhyay
        </Text>
      </Flex>

      <CommandPalette
        open={palette !== null}
        mode={palette ?? "files"}
        files={ws.files.filter((f) => f.kind === "file").map((f) => f.path)}
        commands={commands}
        onOpenFile={ws.openFile}
        onClose={() => setPalette(null)}
      />
      <Dialog.Root open={showPackages} onOpenChange={(e) => setShowPackages(e.open)} size="sm" placement="center">
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content mx="4">
              <Dialog.Header>
                <Dialog.Title>Installed packages</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body pb="6">{packagesList}</Dialog.Body>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
      <SettingsDialog open={showSettings} onClose={() => setShowSettings(false)} />
      <TemplateGallery
        open={gallery !== null}
        filter={gallery ?? {}}
        templates={templates}
        projects={ws.projects}
        onCreate={async (t) => {
          await openTemplate(ws, templates.catalog!, t);
          setGallery(null);
        }}
        onClose={() => setGallery(null)}
      />
      <PyWindowDialog window={py.pyWindow} call={py.callWindow} onClose={py.closeWindow} />
      {/* A gallery opened from a link comes first; the tour waits until it closes. */}
      <Walkthrough ref={walkthrough} ready={ws.loaded && gallery === null} />
      <ShortcutsDialog open={showShortcuts} onClose={() => setShowShortcuts(false)} commands={commands} />
    </Flex>
  );
}
