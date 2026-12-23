import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { parseForm5, type Form5Course } from "./parseForm5";

const MAX_BYTES = 10 * 1024 * 1024;
// a Form 5 is a page or two; these stop a crafted PDF from freezing the tab
const MAX_PAGES = 10;
const MAX_ITEMS = 5000; // per page
const MAX_MS = 20_000;

// messages we wrote ourselves, so the catch below can tell them from pdfjs errors
class ReadError extends Error {}

/**
 * Reads the courses off a Form 5 PDF, entirely in this browser: the file and its
 * text are never sent, stored or logged.
 *
 * @param signal Abort it to stop a read nobody is waiting for any more.
 *
 * @throws An Error whose message is safe to show the user.
 */
export async function readForm5Pdf(file: File, signal?: AbortSignal): Promise<Form5Course[]> {
  if (file.size > MAX_BYTES) throw new Error("That file is over 10 MB. Choose your Form 5 PDF.");
  const unreadable = () => {
    throw new Error("Couldn't read that file. Try again.");
  };
  // the name and type can lie, so check how the file starts: a renamed program or script stops here
  if ((await file.slice(0, 5).text().catch(unreadable)) !== "%PDF-") {
    throw new Error("That file isn't a PDF. Choose your Form 5 PDF.");
  }

  // loaded only once a file is picked: pdfjs is large.
  // offline, don't even try: a failed chunk load reloads the page, and there is no page to reload to
  const offline = "Couldn't load the PDF reader. Check your connection and try again.";
  if (navigator.onLine === false) throw new Error(offline);
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs").catch(() => {
    throw new Error(offline);
  });
  // fails if the file was moved, or is in a cloud folder that isn't downloaded
  const data = new Uint8Array(await file.arrayBuffer().catch(unreadable));
  signal?.throwIfAborted();
  // errors only: pdfjs warnings can quote the document
  const verbosity = pdfjs.VerbosityLevel.ERRORS;
  // our own worker, so it can be killed at any point: task.destroy() waits for a reply that a stuck
  // one never sends, and pdfjs can't stop one that is still starting
  const thread = new Worker(workerUrl, { type: "module" });
  const worker = pdfjs.PDFWorker.create({ port: thread, verbosity });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stopped = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new ReadError("That PDF took too long to read. Download your Form 5 again and retry.")),
      MAX_MS,
    );
    signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
    thread.addEventListener("error", () => reject(new Error("the pdf worker failed")), { once: true });
  });

  const read = async () => {
    let hasText = false;
    let courses: Form5Course[] | null = null;
    const pdf = await pdfjs.getDocument({ data, worker, verbosity }).promise;
    // pdfjs never runs these, but a real Form 5 has neither
    if ((await pdf.hasJSActions()) || (await pdf.getAttachments())) {
      throw new ReadError(
        "That PDF has scripts or attached files in it, so StreakLy won't open it. Download your Form 5 again and retry.",
      );
    }
    for (let n = 1; n <= Math.min(pdf.numPages, MAX_PAGES) && !courses; n++) {
      const content = await (await pdf.getPage(n)).getTextContent();
      const items = content.items.flatMap((i) =>
        "str" in i && i.str.trim() ? [{ text: i.str, x: i.transform[4], y: i.transform[5] }] : [],
      );
      hasText ||= items.length > 0;
      courses = parseForm5(items.slice(0, MAX_ITEMS));
    }
    return { hasText, courses };
  };
  let result: Awaited<ReturnType<typeof read>>;
  try {
    result = await Promise.race([read(), stopped]);
  } catch (error) {
    if (error instanceof ReadError) throw error;
    const name = error instanceof Error ? error.name : "";
    throw new Error(
      name === "PasswordException"
        ? "That PDF is password-protected. Remove the password and try again."
        : name === "InvalidPDFException"
          ? "Couldn't read that file as a PDF. Download your Form 5 again and retry."
          : // anything else is likely the worker failing to download
            "Couldn't open your Form 5. Check your connection and try again.",
      { cause: error },
    );
  } finally {
    clearTimeout(timer);
    worker.destroy();
    thread.terminate();
  }

  const { hasText, courses } = result;
  if (!hasText) {
    throw new Error("That PDF has no text in it. StreakLy needs the original PDF, not a photo or scan.");
  }
  if (!courses) {
    throw new Error(
      "That doesn't look like a UP Form 5. Choose the original PDF you downloaded, not a photo or scan.",
    );
  }
  if (courses.length === 0) throw new Error("No courses found on that Form 5.");
  return courses;
}
