import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  FlaskConical,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  ResultPill,
  Skeleton,
} from "../components/ui";
import { api } from "../lib/api";
import { errorText } from "../lib/errors";
import { downloadBlob, formatPercent, formatPktShort } from "../lib/format";

function SummaryTile({
  label,
  value,
  hint,
  tone = "",
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: string;
}) {
  return (
    <div>
      <p className="label">{label}</p>
      <p className={`num mt-1 text-2xl font-semibold ${tone || "text-text"}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export default function TestResults() {
  const query = useQuery({
    queryKey: ["test-results", 500],
    queryFn: () => api.testResults(500),
  });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const summary = query.data;
  const rows = summary?.rows ?? [];
  const displayed = rows.slice(0, 100);

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await api.testResultsCsv();
      await downloadBlob(blob, "sentinel-test-results.csv");
    } catch (error) {
      setExportError(errorText(error));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Accuracy"
        description="Labelled events compare what the face engine returned with the expected outcome. Use this to tune tolerance and enrollment quality."
        actions={
          <Button
            variant="secondary"
            icon={Download}
            loading={exporting}
            disabled={!summary || summary.labelled === 0}
            onClick={() => void exportCsv()}
          >
            Export CSV
          </Button>
        }
      />

      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full" />
          ))}
        </div>
      ) : query.isError ? (
        <Card>
          <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
        </Card>
      ) : summary && summary.labelled === 0 ? (
        <Card>
          <EmptyState
            icon={FlaskConical}
            title="No labelled events yet"
            description="Open an event, set its expected outcome under Labelling, and it appears here with a match verdict."
            action={
              <Link
                to="/events"
                className="inline-flex min-h-11 items-center rounded-md bg-teal-500 px-4 text-sm font-semibold text-navy-900 hover:bg-teal-600"
              >
                Go to events
              </Link>
            }
          />
        </Card>
      ) : summary ? (
        <div className="space-y-4">
          {exportError ? (
            <p role="alert" className="text-sm text-alarm">
              {exportError}
            </p>
          ) : null}

          <Card>
            <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)]">
              <div>
                <p className="label">Match accuracy</p>
                <p className="num mt-1 text-[2rem] font-bold leading-none">
                  {formatPercent(summary.accuracy)}
                </p>
                <div
                  role="progressbar"
                  aria-label="Label match accuracy"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={summary.accuracy}
                  className="mt-3 h-2 overflow-hidden rounded-full bg-raised"
                >
                  <div
                    className="h-full rounded-full bg-teal-500"
                    style={{ width: `${Math.min(100, Math.max(0, summary.accuracy))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted">
                  {summary.correct} of {summary.labelled} labelled events match.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                <SummaryTile label="Labelled" value={String(summary.labelled)} hint="Newest first" />
                <SummaryTile
                  label="False accepts"
                  value={String(summary.false_accepts)}
                  hint="Known when not expected"
                  tone={summary.false_accepts > 0 ? "text-alarm" : undefined}
                />
                <SummaryTile
                  label="False rejects"
                  value={String(summary.false_rejects)}
                  hint="Expected known, missed"
                  tone={summary.false_rejects > 0 ? "text-warn" : undefined}
                />
                <SummaryTile
                  label="Avg latency"
                  value={`${summary.avg_latency_ms.toFixed(0)} ms`}
                  hint="Backend engine time"
                />
                <SummaryTile label="Rows shown" value={`${displayed.length}`} hint={`of ${summary.total}`} />
                <SummaryTile
                  label="Engine"
                  value="Backend"
                  hint="ESP32-CAM captures only"
                />
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="Recent labelled events" hint="Verdict against the expected outcome" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-collapse text-sm">
                <caption className="sr-only">Labelled face verification results</caption>
                <thead>
                  <tr className="border-b border-line bg-raised text-left">
                    <th scope="col" className="label px-4 py-2.5 font-semibold">Time</th>
                    <th scope="col" className="label px-4 py-2.5 font-semibold">Result</th>
                    <th scope="col" className="label px-4 py-2.5 font-semibold">Expected</th>
                    <th scope="col" className="label px-4 py-2.5 font-semibold">Verdict</th>
                    <th scope="col" className="label px-4 py-2.5 font-semibold">Latency</th>
                  </tr>
                </thead>
                <tbody>
                  {displayed.map((row) => (
                    <tr key={row.id} className="table-row h-11">
                      <td className="num whitespace-nowrap px-4 py-2 text-muted">
                        {formatPktShort(row.created_at)}
                      </td>
                      <td className="px-4 py-2">
                        <ResultPill result={row.result} />
                      </td>
                      <td className="px-4 py-2">
                        {row.expected_label ? (
                          <ResultPill result={row.expected_label as "KNOWN" | "UNKNOWN" | "NOFACE"} />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-2">
                        {row.correct === null ? (
                          <span className="text-muted">—</span>
                        ) : row.correct ? (
                          <span className="inline-flex items-center gap-1.5 text-ok">
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Matches
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-alarm">
                            <XCircle className="h-4 w-4" aria-hidden="true" /> Differs
                          </span>
                        )}
                      </td>
                      <td className="num px-4 py-2 text-muted">
                        {row.latency_ms === null ? "—" : `${row.latency_ms} ms`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > displayed.length ? (
              <p className="border-t border-line px-4 py-3 text-xs text-muted">
                Showing the newest {displayed.length} of {rows.length} labelled events. Export CSV for
                the full set.
              </p>
            ) : null}
          </Card>

          <p className="flex items-start gap-2 text-xs text-subtle">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            False accepts matter most for security: a stranger reported as known. Keep tolerance
            conservative and enroll several samples.
          </p>
        </div>
      ) : null}
    </div>
  );
}
