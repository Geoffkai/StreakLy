import { beforeEach, describe, expect, it, vi } from "vitest";
import { readForm5Pdf } from "./readForm5Pdf";
import { parseForm5 } from "./parseForm5";

const getDocument = vi.fn();
vi.mock("pdfjs-dist/legacy/build/pdf.mjs", () => ({
  GlobalWorkerOptions: {},
  VerbosityLevel: { ERRORS: 0 },
  getDocument: () => getDocument(),
}));
vi.mock("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url", () => ({ default: "worker.js" }));
vi.mock("./parseForm5", () => ({ parseForm5: vi.fn(() => null) }));

const file = new File(["x"], "form.pdf");

// a PDF of `numPages` pages, each with `perPage` text items
function fakePdf(numPages: number, perPage: number) {
  const items = Array.from({ length: perPage }, () => ({ str: "a", transform: [1, 0, 0, 1, 0, 0] }));
  const getPage = vi.fn(async () => ({ getTextContent: async () => ({ items }) }));
  return { numPages, getPage };
}

beforeEach(() => vi.clearAllMocks());

describe("readForm5Pdf offline", () => {
  it("says to check the connection before loading the PDF reader", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    await expect(readForm5Pdf(file)).rejects.toThrow("Check your connection");
    expect(getDocument).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("readForm5Pdf limits", () => {
  it("reads at most 10 pages and 5,000 text items of each", async () => {
    const pdf = fakePdf(50, 6000);
    getDocument.mockReturnValue({ promise: Promise.resolve(pdf), destroy: vi.fn() });
    await expect(readForm5Pdf(file)).rejects.toThrow("doesn't look like a UP Form 5");
    expect(pdf.getPage).toHaveBeenCalledTimes(10);
    expect(vi.mocked(parseForm5).mock.calls[0][0]).toHaveLength(5000);
  });

  it("destroys the pdfjs task as soon as the caller aborts", async () => {
    const destroy = vi.fn();
    getDocument.mockReturnValue({ promise: new Promise(() => {}), destroy });
    const controller = new AbortController();
    void readForm5Pdf(file, controller.signal);
    await vi.waitFor(() => expect(getDocument).toHaveBeenCalled());
    expect(destroy).not.toHaveBeenCalled();
    controller.abort();
    expect(destroy).toHaveBeenCalledOnce();
  });
});
