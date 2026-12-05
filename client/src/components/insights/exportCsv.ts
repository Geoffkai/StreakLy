type CsvSession = {
  local_date: string;
  subject_name: string;
  topic_name: string;
  started_at: string;
  ended_at: string;
  duration_seconds: number;
  is_shared: boolean;
};

// a comma, quote or line break would split the cell, so wrap it in quotes and double any inner quotes
function csvField(value: string | number | boolean): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function downloadSessionsCsv(
  sessions: CsvSession[],
  fileName = "streakly-sessions.csv",
) {
  const header = [
    "date",
    "subject",
    "topic",
    "started_at",
    "ended_at",
    "duration_minutes",
    "shared",
  ];
  const rows = sessions.map((s) => [
    s.local_date,
    s.subject_name,
    s.topic_name,
    s.started_at,
    s.ended_at,
    Math.round(s.duration_seconds / 60),
    s.is_shared,
  ]);
  const csv = [header, ...rows]
    .map((row) => row.map(csvField).join(","))
    // CSV's standard line break (RFC 4180)
    .join("\r\n");

  // the file is made in the browser: a Blob gets a temporary URL that a hidden link downloads
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
