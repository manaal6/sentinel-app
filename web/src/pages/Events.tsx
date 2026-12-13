import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useSearchParams } from "react-router-dom";

import { AuthImage } from "../components/AuthImage";
import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  ResultPill,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import { api } from "../lib/api";
import { errorText } from "../lib/errors";
import {
  downloadBlob,
  formatPkt,
  formatPktShort,
  relativeTime,
} from "../lib/format";
import type { EventItem, EventResult } from "../lib/types";

const LIMIT = 25;

const RESULT_OPTIONS: { value: "" | EventResult; label: string }[] = [
  { value: "", label: "All" },
  { value: "UNKNOWN", label: "Unknown" },
  { value: "KNOWN", label: "Known" },
  { value: "NOFACE", label: "No face" },
];

function isResult(value: string | null): value is EventResult {
  return value === "KNOWN" || value === "UNKNOWN" || value === "NOFACE";
}

function EventDrawer({ eventId, onClose }: { eventId: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { isOwner } = useAuth();
  const closeRef = useRef<HTMLButtonElement>(null);
  const query = useQuery({
    queryKey: ["events", "one", eventId],
    queryFn: () => api.event(eventId),
  });
  const event = query.data;

  const [expected, setExpected] = useState<"" | EventResult>("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (event) setExpected(event.expected_label ?? "");
  }, [event?.id, event?.expected_label, event]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const saveLabel = async () => {
    if (!event) return;
    setSaving(true);
    setMessage(null);
    try {
      await api.labelEvent(event.id, expected === "" ? null : expected);
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      await queryClient.invalidateQueries({ queryKey: ["test-results"] });
      setMessage({ tone: "ok", text: "Expected outcome saved." });
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setSaving(false);
    }
  };

  const deleteEvent = async () => {
    if (!event) return;
    setDeleting(true);
    try {
      await api.deleteEvent(event.id);
      await queryClient.invalidateQueries({ queryKey: ["events"] });
      await queryClient.invalidateQueries({ queryKey: ["test-results"] });
      setDeleteOpen(false);
      onClose();
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setDeleting(false);
    }
  };

  const matchesLabel =
    event?.expected_label !== null && event?.expected_label !== undefined
      ? event.result === event.expected_label
      : null;

  return (
    <div className="fixed inset-0 z-40">
      <div
        className="absolute inset-0 animate-fade-in bg-navy-900/60"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="event-title"
        className="absolute right-0 top-0 flex h-full w-full max-w-xl animate-drawer-in flex-col border-l border-line bg-surface shadow-drawer"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="label">Event</p>
            <h2 id="event-title" className="text-lg font-semibold">
              Event #{eventId}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close event"
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-raised hover:text-text"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {query.isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="aspect-[4/3] w-full" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : query.isError || !event ? (
            <ErrorState message={errorText(query.error)} onRetry={() => void query.refetch()} />
          ) : (
            <>
              <div className="border-b border-line bg-raised">
                <AuthImage
                  kind="event"
                  id={event.id}
                  alt={`Captured frame for ${event.result.toLowerCase()} event ${event.id}`}
                  className="aspect-[4/3] w-full object-contain"
                />
              </div>

              <div className="space-y-4 px-5 py-4">
                <div className="flex flex-wrap items-center gap-2">
                  <ResultPill result={event.result} />
                  {event.expected_label ? (
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      Expected:
                      <ResultPill result={event.expected_label} />
                      {matchesLabel === true ? (
                        <span className="inline-flex items-center gap-1 text-ok">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Matches
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-alarm">
                          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Differs
                        </span>
                      )}
                    </span>
                  ) : null}
                </div>

                <dl className="grid grid-cols-2 gap-4">
                  <div>
                    <dt className="label">Captured</dt>
                    <dd className="num mt-1 text-sm">{formatPkt(event.created_at)}</dd>
                  </div>
                  <div>
                    <dt className="label">Detected</dt>
                    <dd className="mt-1 text-sm">{event.name ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="label">Confidence</dt>
                    <dd className="num mt-1 text-sm">
                      {event.confidence === null ? "—" : `${Math.round(event.confidence * 100)}%`}
                    </dd>
                  </div>
                  <div>
                    <dt className="label">Latency</dt>
                    <dd className="num mt-1 text-sm">
                      {event.latency_ms === null ? "—" : `${event.latency_ms} ms`}
                    </dd>
                  </div>
                  <div>
                    <dt className="label">Device</dt>
                    <dd className="mono mt-1 truncate">{event.device_id}</dd>
                  </div>
                  <div>
                    <dt className="label">Photo</dt>
                    <dd className="mono mt-1 truncate">{event.photo_path ?? "Not stored"}</dd>
                  </div>
                </dl>
                <p className="text-xs text-subtle">Received {relativeTime(event.created_at)}</p>
              </div>

              {isOwner ? (
                <div className="border-t border-line px-5 py-4">
                  <h3 className="text-sm font-semibold">Labelling</h3>
                  <p className="mt-1 text-xs text-muted">
                    Set what should have happened. Labelled events feed the accuracy report.
                  </p>
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-40 flex-1">
                      <label htmlFor="expected" className="label mb-1.5 block">
                        Expected outcome
                      </label>
                      <select
                        id="expected"
                        value={expected}
                        onChange={(change: ChangeEvent<HTMLSelectElement>) =>
                          setExpected(change.target.value as "" | EventResult)
                        }
                        className="field"
                      >
                        <option value="">Not set</option>
                        <option value="KNOWN">Known face</option>
                        <option value="UNKNOWN">Unknown face</option>
                        <option value="NOFACE">No face</option>
                      </select>
                    </div>
                    <Button variant="primary" loading={saving} onClick={() => void saveLabel()}>
                      Save label
                    </Button>
                  </div>
                  {message ? (
                    <p
                      role="status"
                      className={
                        message.tone === "ok" ? "mt-2 text-xs text-ok" : "mt-2 text-xs text-alarm"
                      }
                    >
                      {message.text}
                    </p>
                  ) : null}
                  <div className="mt-4 border-t border-line pt-4">
                    <Button
                      variant="danger"
                      icon={Trash2}
                      onClick={() => setDeleteOpen(true)}
                      size="sm"
                    >
                      Delete event
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this event?"
        description="The event row and its captured photo are removed permanently. Exports will no longer include it."
        confirmLabel="Delete event"
        loading={deleting}
        onConfirm={() => void deleteEvent()}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
}

export default function Events() {
  const [searchParams, setSearchParams] = useSearchParams();
  const resultParam = searchParams.get("result");
  const result: "" | EventResult = isResult(resultParam) ? resultParam : "";
  const selectedParam = searchParams.get("event");
  const selectedId = selectedParam ? Number(selectedParam) : null;

  const [nameInput, setNameInput] = useState("");
  const [queryName, setQueryName] = useState("");
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQueryName(nameInput.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [nameInput]);

  const listQuery = useQuery({
    queryKey: ["events", "list", { result, name: queryName, page }],
    queryFn: () =>
      api.events({
        result: result || undefined,
        name: queryName || undefined,
        limit: LIMIT,
        offset: page * LIMIT,
      }),
    placeholderData: keepPreviousData,
  });

  const openEvent = useCallback(
    (id: number) => {
      const next = new URLSearchParams(searchParams);
      next.set("event", String(id));
      setSearchParams(next);
    },
    [searchParams, setSearchParams],
  );

  const closeEvent = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete("event");
    setSearchParams(next);
  }, [searchParams, setSearchParams]);

  const applyResult = (nextResult: "" | EventResult) => {
    const next = new URLSearchParams(searchParams);
    if (nextResult) next.set("result", nextResult);
    else next.delete("result");
    next.delete("event");
    setSearchParams(next);
    setPage(0);
  };

  const resetFilters = () => {
    setNameInput("");
    setQueryName("");
    setPage(0);
    setSearchParams(new URLSearchParams());
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await api.eventsCsv({
        result: result || undefined,
        name: queryName || undefined,
      });
      await downloadBlob(blob, "sentinel-events.csv");
    } catch (error) {
      setExportError(errorText(error));
    } finally {
      setExporting(false);
    }
  };

  const events = listQuery.data ?? [];
  const filtered = Boolean(result) || Boolean(queryName);

  return (
    <div>
      <PageHeader
        title="Events"
        description="Every face check the unit reports. Open a row for the captured frame; owners can label the expected outcome and delete records."
        actions={
          <Button variant="secondary" icon={Download} loading={exporting} onClick={() => void exportCsv()}>
            Export CSV
          </Button>
        }
      />

      <Card className="mb-4">
        <div className="flex flex-wrap items-center gap-2 p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by result">
            {RESULT_OPTIONS.map((option) => (
              <button
                key={option.value || "all"}
                type="button"
                aria-pressed={result === option.value}
                onClick={() => applyResult(option.value)}
                className={
                  result === option.value
                    ? "min-h-9 rounded-md bg-teal-500 px-3 text-xs font-semibold text-navy-900"
                    : "min-h-9 rounded-md border border-line px-3 text-xs font-semibold text-muted hover:bg-raised hover:text-text"
                }
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="relative ml-auto min-w-52 flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={nameInput}
              onChange={(event) => setNameInput(event.target.value)}
              placeholder="Search person"
              aria-label="Search by person name"
              className="field pl-9"
            />
          </div>

          {filtered ? (
            <Button variant="ghost" size="sm" icon={X} onClick={resetFilters}>
              Reset
            </Button>
          ) : null}
        </div>
        {exportError ? (
          <p role="alert" className="border-t border-line px-4 py-2 text-xs text-alarm">
            {exportError}
          </p>
        ) : null}
      </Card>

      <Card>
        {listQuery.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <Skeleton key={index} className="h-11 w-full" />
            ))}
          </div>
        ) : listQuery.isError ? (
          <ErrorState message={errorText(listQuery.error)} onRetry={() => void listQuery.refetch()} />
        ) : events.length === 0 ? (
          <EmptyState
            icon={filtered ? Search : Activity}
            title={filtered ? "No events match these filters" : "No events yet"}
            description={
              filtered
                ? "Try another result, clear the search, or widen the range."
                : "Events appear when the PIR sensor triggers a capture. Trigger the unit to see the first one."
            }
            action={
              filtered ? (
                <Button variant="secondary" onClick={resetFilters}>
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] border-collapse text-sm">
              <caption className="sr-only">Face verification events</caption>
              <thead>
                <tr className="border-b border-line bg-raised text-left">
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Time</th>
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Result</th>
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Person</th>
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Conf.</th>
                  <th scope="col" className="label hidden px-4 py-2.5 font-semibold sm:table-cell">Latency</th>
                  <th scope="col" className="label hidden px-4 py-2.5 font-semibold md:table-cell">Device</th>
                  <th scope="col" className="px-4 py-2.5">
                    <span className="sr-only">Open</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((event: EventItem) => (
                  <tr
                    key={event.id}
                    onClick={() => openEvent(event.id)}
                    className="table-row h-11 cursor-pointer hover:bg-raised"
                  >
                    <td className="num whitespace-nowrap px-4 py-2 text-muted">
                      {formatPktShort(event.created_at)}
                    </td>
                    <td className="px-4 py-2">
                      <ResultPill result={event.result} />
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2 font-medium">
                      {event.name ?? (event.result === "UNKNOWN" ? "Unknown person" : "—")}
                    </td>
                    <td className="num px-4 py-2 text-muted">
                      {event.confidence === null ? "—" : `${Math.round(event.confidence * 100)}%`}
                    </td>
                    <td className="num hidden px-4 py-2 text-muted sm:table-cell">
                      {event.latency_ms === null ? "—" : `${event.latency_ms} ms`}
                    </td>
                    <td className="mono hidden truncate px-4 py-2 text-subtle md:table-cell">
                      {event.device_id}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <button
                        type="button"
                        onClick={(click) => {
                          click.stopPropagation();
                          openEvent(event.id);
                        }}
                        aria-label={`Open event ${event.id}`}
                        className="min-h-9 rounded-md px-2 text-xs font-semibold text-teal-600 hover:bg-teal-500/10 dark:text-teal-500"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {events.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-3">
            <p className="text-xs text-muted">
              Page {page + 1} · {events.length} shown{LIMIT === events.length ? "+" : ""}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                icon={ChevronLeft}
                disabled={page === 0 || listQuery.isFetching}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={events.length < LIMIT || listQuery.isFetching}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      {selectedId !== null && !Number.isNaN(selectedId) ? (
        <EventDrawer eventId={selectedId} onClose={closeEvent} />
      ) : null}
    </div>
  );
}
