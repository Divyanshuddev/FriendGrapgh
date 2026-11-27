"use client";

import React, { useState } from "react";
import { toPng, toSvg } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCode2,
  FileJson,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Upload,
  X,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { Connection, ImportResponse, Network, Person } from "@/types";

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
  network: Network;
  people: Person[];
  connections: Connection[];
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onImported: () => void;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ImportExportModal({
  open,
  onClose,
  network,
  people,
  connections,
  canvasRef,
  onImported,
}: ImportExportModalProps) {
  const [tab, setTab] = useState<"export" | "import">("export");
  const [importFormat, setImportFormat] = useState<"csv" | "json">("csv");
  const [importContent, setImportContent] = useState("");
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [preview, setPreview] = useState<ImportResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const slug =
    network.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "network";

  const handleExportJson = async () => {
    const text = await apiFetch<string>(`/api/networks/${network.id}/export?format=json`);
    triggerDownload(new Blob([text], { type: "application/json" }), `${slug}-graph.json`);
  };

  const handleExportCsv = async () => {
    const text = await apiFetch<string>(`/api/networks/${network.id}/export?format=csv`);
    triggerDownload(new Blob([text], { type: "text/csv" }), `${slug}-contacts.csv`);
  };

  const handleExportPng = async () => {
    const viewport = canvasRef.current?.querySelector(".react-flow__viewport") as HTMLElement | null;
    const target = (canvasRef.current?.querySelector(".react-flow") as HTMLElement | null) || viewport;
    if (!target) return;
    const dataUrl = await toPng(target, {
      backgroundColor: "#F1F3F6",
      pixelRatio: 2,
    });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${slug}-canvas.png`;
    a.click();
  };

  const handleExportSvg = async () => {
    const target = canvasRef.current?.querySelector(".react-flow") as HTMLElement | null;
    if (!target) return;
    const dataUrl = await toSvg(target, { backgroundColor: "#F1F3F6" });
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${slug}-canvas.svg`;
    a.click();
  };

  const handleExportPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(`FriendGraph Summary: ${network.name}`, 14, 20);
    doc.setFontSize(10);
    doc.text(`Total People: ${people.length}   |   Total Connections: ${connections.length}`, 14, 28);
    let y = 38;

    doc.setFontSize(12);
    doc.text("People", 14, y);
    y += 7;
    doc.setFontSize(9);
    people.forEach((p, idx) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      const line = `${idx + 1}. ${p.name}${p.relationship_category ? ` (${p.relationship_category})` : ""}${
        p.location ? ` - ${p.location}` : ""
      }${p.email ? ` - ${p.email}` : ""}`;
      doc.text(line.slice(0, 95), 14, y);
      y += 5.5;
    });

    y += 6;
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(12);
    doc.text("Connections", 14, y);
    y += 7;
    doc.setFontSize(9);
    const byId = Object.fromEntries(people.map((p) => [p.id, p.name]));
    connections.forEach((c) => {
      if (y > 275) {
        doc.addPage();
        y = 20;
      }
      const arrow = c.is_directed ? "->" : "<->";
      const line = `${byId[c.source_person_id] || "?"} ${arrow} ${byId[c.target_person_id] || "?"} [${c.relationship_type}]`;
      doc.text(line.slice(0, 95), 14, y);
      y += 5.5;
    });

    doc.save(`${slug}-summary.pdf`);
  };

  const handlePreview = async () => {
    if (!importContent.trim()) {
      setError("Please select a file or paste CSV / JSON content.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiFetch<ImportResponse>(`/api/networks/${network.id}/import`, {
        method: "POST",
        body: JSON.stringify({
          format: importFormat,
          content: importContent,
          dry_run: true,
          skip_duplicates: skipDuplicates,
        }),
      });
      setPreview(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse import data");
    } finally {
      setBusy(false);
    }
  };

  const handleCommitImport = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<ImportResponse>(`/api/networks/${network.id}/import`, {
        method: "POST",
        body: JSON.stringify({
          format: importFormat,
          content: importContent,
          dry_run: false,
          skip_duplicates: skipDuplicates,
        }),
      });
      setMessage(
        `Imported ${res.imported_people_count} new people and ${res.imported_connections_count} connections.`
      );
      setPreview(null);
      onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--text-main)]">
            Import & Export — {network.name}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-[var(--border)] flex gap-4 text-sm font-medium">
          <button
            onClick={() => setTab("export")}
            className={`pb-2.5 border-b-2 ${
              tab === "export"
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            Export Graph & Contacts
          </button>
          <button
            onClick={() => setTab("import")}
            className={`pb-2.5 border-b-2 ${
              tab === "import"
                ? "border-[var(--primary)] text-[var(--primary)]"
                : "border-transparent text-[var(--text-muted)]"
            }`}
          >
            Import CSV / JSON
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === "export" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={handleExportJson}
                className="flex items-center gap-3 p-4 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--bg-main)] text-left"
              >
                <FileJson className="w-6 h-6 text-[var(--primary)] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">FriendGraph JSON</p>
                  <p className="text-xs text-[var(--text-muted)]">Full graph, positions & styles</p>
                </div>
              </button>
              <button
                onClick={handleExportCsv}
                className="flex items-center gap-3 p-4 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--bg-main)] text-left"
              >
                <FileSpreadsheet className="w-6 h-6 text-[var(--success)] shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">Contacts CSV</p>
                  <p className="text-xs text-[var(--text-muted)]">Spreadsheet-ready contact table</p>
                </div>
              </button>
              <button
                onClick={handleExportPng}
                className="flex items-center gap-3 p-4 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--bg-main)] text-left"
              >
                <ImageIcon className="w-6 h-6 text-sky-500 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">Canvas Image (PNG)</p>
                  <p className="text-xs text-[var(--text-muted)]">High-resolution snapshot</p>
                </div>
              </button>
              <button
                onClick={handleExportSvg}
                className="flex items-center gap-3 p-4 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--bg-main)] text-left"
              >
                <FileCode2 className="w-6 h-6 text-violet-500 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[var(--text-main)]">Vector Graphic (SVG)</p>
                  <p className="text-xs text-[var(--text-muted)]">Scalable diagram export</p>
                </div>
              </button>
              <button
                onClick={handleExportPdf}
                className="sm:col-span-2 flex items-center justify-between p-4 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] bg-[var(--bg-main)] text-left"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-6 h-6 text-rose-500 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[var(--text-main)]">Network Summary PDF</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      Printable directory of people and relationships
                    </p>
                  </div>
                </div>
                <Download className="w-4 h-4 text-[var(--text-muted)]" />
              </button>
            </div>
          )}

          {tab === "import" && (
            <div className="space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-[var(--danger)]">
                  {error}
                </div>
              )}
              {message && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-[var(--success)] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" /> {message}
                </div>
              )}

              <div className="flex items-center gap-3">
                <div className="flex rounded-lg border border-[var(--border)] overflow-hidden text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setImportFormat("csv");
                      setPreview(null);
                    }}
                    className={`px-3 py-1.5 font-medium ${
                      importFormat === "csv"
                        ? "bg-[var(--primary)] text-white"
                        : "bg-[var(--bg-main)] text-[var(--text-muted)]"
                    }`}
                  >
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportFormat("json");
                      setPreview(null);
                    }}
                    className={`px-3 py-1.5 font-medium ${
                      importFormat === "json"
                        ? "bg-[var(--primary)] text-white"
                        : "bg-[var(--bg-main)] text-[var(--text-muted)]"
                    }`}
                  >
                    FriendGraph JSON
                  </button>
                </div>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border)] text-xs font-medium cursor-pointer hover:bg-[var(--bg-muted)]">
                  <Upload className="w-3.5 h-3.5" /> Load File
                  <input
                    type="file"
                    accept={importFormat === "csv" ? ".csv,text/csv" : ".json,application/json"}
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        setImportContent(await f.text());
                        setPreview(null);
                      }
                    }}
                  />
                </label>
              </div>

              <textarea
                rows={6}
                value={importContent}
                onChange={(e) => {
                  setImportContent(e.target.value);
                  setPreview(null);
                }}
                placeholder={
                  importFormat === "csv"
                    ? "name,email,phone,location,company,relationship_category\nFull Name,email@example.com,Phone Number,Location,Company,Relationship Category"
                    : '{"format":"friendgraph-v1","nodes":[...],"connections":[...]}'
                }
                className="w-full p-3 rounded-xl border border-[var(--border)] bg-[var(--bg-main)] font-mono text-xs text-[var(--text-main)]"
              />

              <label className="flex items-center gap-2 text-xs text-[var(--text-main)]">
                <input
                  type="checkbox"
                  checked={skipDuplicates}
                  onChange={(e) => setSkipDuplicates(e.target.checked)}
                  className="accent-[var(--primary)]"
                />
                Reuse existing contacts when duplicate name or email is detected
              </label>

              {preview && (
                <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg-main)] space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Preview: {preview.parsed_count} contacts parsed</span>
                    {preview.duplicate_count > 0 && (
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {preview.duplicate_count} potential duplicates
                      </span>
                    )}
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-1 text-xs">
                    {preview.rows.map((r, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between py-1 px-2 rounded bg-[var(--bg-surface)]"
                      >
                        <span className="font-medium text-[var(--text-main)]">
                          {r.name}
                          {r.location ? ` (${r.location})` : ""}
                        </span>
                        {r.is_duplicate ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600">
                            {r.duplicate_reason}
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-[var(--success)]">
                            New
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handlePreview}
                  disabled={busy}
                  className="px-4 py-2 rounded-lg border border-[var(--border)] text-xs font-medium hover:bg-[var(--bg-muted)]"
                >
                  {busy ? "Checking..." : "Preview Import"}
                </button>
                {preview && (
                  <button
                    type="button"
                    onClick={handleCommitImport}
                    disabled={busy}
                    className="px-4 py-2 rounded-lg bg-[var(--primary)] text-white text-xs font-semibold"
                  >
                    {busy ? "Importing..." : "Confirm & Import"}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
