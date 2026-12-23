import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readForm5Pdf } from "./readForm5Pdf";
import { parseForm5 } from "./parseForm5";

const getDocument = vi.fn();
const killWorker = vi.fn();
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: {},
  VerbosityLevel: { ERRORS: 0 },
  PDFWorker: { create: () => ({ destroy: vi.fn() }) },
  getDocument: () => getDocument(),
}));
vi.mock("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url", () => ({ default: "worker.js" }));
vi.mock("./parseForm5", () => ({ parseForm5: vi.fn(() => null) }));

let worker: EventTarget;
class FakeWorker extends EventTarget {
  terminate = killWorker;
  constructor() {
    super();
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    worker = this;
  }
}

const file = new File(["%PDF-1.4"], "form.pdf");

// a PDF of `numPages` pages, each with `perPage` text items
function fakePdf(numPages: number, perPage: number) {
  const items = Array.from({ length: perPage }, () => ({ str: "a", transform: [1, 0, 0, 1, 0, 0] }));
  const getPage = vi.fn(async () => ({ getTextContent: async () => ({ items }) }));
  return {
    numPages,
    getPage,
    hasJSActions: async () => false,
    getAttachments: async (): Promise<Map<string, unknown> | null> => null,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("Worker", FakeWorker);
});
afterEach(() => vi.unstubAllGlobals());

describe("readForm5Pdf offline", () => {
  it("says to check the connection before loading the PDF reader", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await expect(readForm5Pdf(file)).rejects.toThrow("Check your connection");
    expect(getDocument).not.toHaveBeenCalled();
  });
});

describe("readForm5Pdf limits", () => {
  it("reads at most 10 pages and 5,000 text items of each", async () => {
    const pdf = fakePdf(50, 6000);
    getDocument.mockReturnValue({ promise: Promise.resolve(pdf) });
    await expect(readForm5Pdf(file)).rejects.toThrow("doesn't look like a UP Form 5");
    expect(pdf.getPage).toHaveBeenCalledTimes(10);
    expect(vi.mocked(parseForm5).mock.calls[0][0]).toHaveLength(5000);
  });

  it("kills the reader as soon as the caller aborts", async () => {
    getDocument.mockReturnValue({ promise: new Promise(() => {}) });
    const controller = new AbortController();
    const read = readForm5Pdf(file, controller.signal);
    await vi.waitFor(() => expect(getDocument).toHaveBeenCalled());
    expect(killWorker).not.toHaveBeenCalled();
    controller.abort();
    await expect(read).rejects.toThrow();
    expect(killWorker).toHaveBeenCalled();
  });

  it("says to check the connection when the reader can't start", async () => {
    getDocument.mockReturnValue({ promise: new Promise(() => {}) });
    const read = readForm5Pdf(file);
    await vi.waitFor(() => expect(getDocument).toHaveBeenCalled());
    worker.dispatchEvent(new Event("error"));
    await expect(read).rejects.toThrow("Check your connection");
    expect(killWorker).toHaveBeenCalled();
  });

  describe("on a PDF that never finishes", () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
    afterEach(() => vi.useRealTimers());

    it("gives up after 20 seconds and kills the reader", async () => {
      getDocument.mockReturnValue({ promise: new Promise(() => {}) });
      const read = expect(readForm5Pdf(file)).rejects.toThrow("took too long");
      await vi.waitFor(() => expect(getDocument).toHaveBeenCalled());
      await vi.advanceTimersByTimeAsync(20_000);
      await read;
      expect(killWorker).toHaveBeenCalled();
    });
  });
});

describe("readForm5Pdf unsafe files", () => {
  it.each([
    ["a PHP script", "<?php system($_GET['c']); ?>"],
    ["a Windows program", "MZ\x90\x00"],
    ["a web page", "<script>alert(1)</script>"],
    ["PHP hidden in front of a PDF", "<?php system('id'); ?>\n%PDF-1.4"],
    ["an empty file", ""],
  ])("refuses %s named .pdf without opening it", async (_, content) => {
    const fake = new File([content], "form5.pdf", { type: "application/pdf" });
    await expect(readForm5Pdf(fake)).rejects.toThrow("isn't a PDF");
    expect(getDocument).not.toHaveBeenCalled();
  });

  it("refuses a PDF with scripts before reading its pages", async () => {
    const pdf = { ...fakePdf(1, 1), hasJSActions: async () => true };
    getDocument.mockReturnValue({ promise: Promise.resolve(pdf) });
    await expect(readForm5Pdf(file)).rejects.toThrow("scripts or attached files");
    expect(pdf.getPage).not.toHaveBeenCalled();
  });

  it("refuses a PDF with attached files before reading its pages", async () => {
    const pdf = { ...fakePdf(1, 1), getAttachments: async () => new Map([["run.exe", {}]]) };
    getDocument.mockReturnValue({ promise: Promise.resolve(pdf) });
    await expect(readForm5Pdf(file)).rejects.toThrow("scripts or attached files");
    expect(pdf.getPage).not.toHaveBeenCalled();
  });
});
