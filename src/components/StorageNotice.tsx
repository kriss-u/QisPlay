import { Box, Button, Dialog, Portal, Text } from "@chakra-ui/react";
import { useRef, useState } from "react";
import { LuDownload, LuTriangleAlert } from "react-icons/lu";
import { persistentStorageState, retryPersistentStorage, type PersistentState } from "../workspace/db";
import type { Workspace } from "../workspace/useWorkspace";
import { exportProject } from "./projectArchiveActions";

const SEEN_KEY = "qisplay:storage-notice-seen";
const MESSAGE = "Playground: download a .zip to keep your work";

/**
 * The status bar notice that projects live only in this browser and can be deleted,
 * and the dialog behind it. It is always shown, whatever the browser says about
 * persistence, and never blocks anything. Highlighted until first opened.
 */
export function StorageNotice({ ws }: { ws: Workspace }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(() => {
    try {
      return localStorage.getItem(SEEN_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [state, setState] = useState<PersistentState>("unknown");
  const [result, setResult] = useState<"agreed" | "refused" | null>(null);
  const [pending, setPending] = useState(false);
  const [canAsk] = useState(() => !!navigator.storage?.persist);
  // Answers from the browser are ignored once the dialog has closed or reopened.
  const shown = useRef(false);
  const request = useRef(0);

  const openDialog = () => {
    shown.current = true;
    request.current++;
    setOpen(true);
    setSeen(true);
    setResult(null);
    setState("unknown");
    setPending(false);
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      // Not fatal: it is highlighted again next visit.
    }
    const mine = request.current;
    void persistentStorageState().then((s) => mine === request.current && shown.current && setState(s));
  };
  const closeDialog = () => {
    shown.current = false;
    request.current++;
    setOpen(false);
    setPending(false);
  };
  const ask = async () => {
    const mine = ++request.current;
    setPending(true);
    const agreed = await retryPersistentStorage();
    const s = await persistentStorageState();
    if (mine !== request.current) return;
    setState(s);
    setResult(agreed ? "agreed" : "refused");
    setPending(false);
  };

  return (
    <>
      <Box
        as="button"
        display="inline-flex"
        alignItems="center"
        gap="1"
        ms="auto"
        px="2"
        h="full"
        flexShrink={0}
        cursor="pointer"
        bg={seen ? undefined : "orange.solid"}
        color={seen ? undefined : "orange.contrast"}
        _hover={{ textDecoration: "underline" }}
        aria-label={MESSAGE}
        title="QisPlay is a playground. Click to see how to keep your work."
        onClick={openDialog}
      >
        <LuTriangleAlert />
        <Text as="span" hideBelow="md">
          {MESSAGE}
        </Text>
      </Box>
      <Dialog.Root open={open} onOpenChange={(e) => !e.open && closeDialog()} size="sm" placement="center">
        <Portal>
          <Dialog.Backdrop />
          <Dialog.Positioner>
            <Dialog.Content mx="4">
              <Dialog.Header>
                <Dialog.Title>Save your work</Dialog.Title>
              </Dialog.Header>
              <Dialog.Body pb="2">
                <Text mb="3">
                  QisPlay is a playground, not an IDE. Your projects are stored in this browser and can be deleted. Some
                  browsers, for example Safari, can delete a site's data after a period of non-use.
                </Text>
                <Text mb="3">To keep your work, download it as a .zip.</Text>
                {state === "denied" && <Text mb="3">The browser has not agreed to keep your projects.</Text>}
                {state === "granted" && (
                  <Text mb="3">
                    This browser has agreed to keep your projects. Download a .zip to keep a copy anyway.
                  </Text>
                )}
                {canAsk && state !== "granted" && (
                  <Button size="xs" variant="outline" onClick={() => void ask()} disabled={pending}>
                    Ask the browser again
                  </Button>
                )}
                {result === "agreed" && <Text mt="2">The browser agreed.</Text>}
                {result === "refused" && (
                  <Text mt="2">
                    The browser did not agree.
                    {state === "denied" && " You can allow storage for this site in the browser's site settings."}
                  </Text>
                )}
              </Dialog.Body>
              <Dialog.Footer>
                <Button variant="outline" onClick={closeDialog}>
                  Close
                </Button>
                <Button
                  disabled={!ws.project}
                  onClick={() => {
                    void exportProject(ws);
                    closeDialog();
                  }}
                >
                  <LuDownload /> Download as .zip
                </Button>
              </Dialog.Footer>
            </Dialog.Content>
          </Dialog.Positioner>
        </Portal>
      </Dialog.Root>
    </>
  );
}
