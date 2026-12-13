import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  ScanFace,
  Trash2,
  Upload,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { AuthImage } from "../components/AuthImage";
import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import { api } from "../lib/api";
import { errorText } from "../lib/errors";
import { formatPktShort } from "../lib/format";
import type { Face } from "../lib/types";

const GUIDANCE = [
  ["01", "Enroll 2–3 samples", "Different angles of the same person improve matching. Each sample is one row."],
  ["02", "Face the camera", "Straight-on, eyes open, no heavy backlight. The ESP32-CAM frame is QVGA."],
  ["03", "Watch the first days", "Use Accuracy to catch false accepts and re-enroll if matches drop."],
];

export default function Faces() {
  const { isOwner } = useAuth();
  const queryClient = useQueryClient();
  const facesQuery = useQuery({ queryKey: ["faces"], queryFn: api.faces });

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Face | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    previewRef.current = preview;
  }, [preview]);

  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0] ?? null;
    if (preview) URL.revokeObjectURL(preview);
    setPreview(next ? URL.createObjectURL(next) : null);
    setFile(next);
  };

  const resetForm = () => {
    if (preview) URL.revokeObjectURL(preview);
    setName("");
    setFile(null);
    setPreview(null);
    if (fileInput.current) fileInput.current.value = "";
  };

  const closeForm = () => {
    resetForm();
    setFormOpen(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    setSaving(true);
    setMessage(null);
    try {
      await api.uploadFace(name.trim(), file);
      await queryClient.invalidateQueries({ queryKey: ["faces"] });
      await queryClient.invalidateQueries({ queryKey: ["device"] });
      setMessage({ tone: "ok", text: `${name.trim()} enrolled.` });
      closeForm();
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setSaving(false);
    }
  };

  const deleteFace = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteFace(deleteTarget.id);
      await queryClient.invalidateQueries({ queryKey: ["faces"] });
      await queryClient.invalidateQueries({ queryKey: ["device"] });
      setDeleteTarget(null);
      setMessage({ tone: "ok", text: `${deleteTarget.name} removed.` });
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setDeleting(false);
    }
  };

  const clearAll = async () => {
    setClearing(true);
    try {
      await api.clearFaces();
      await queryClient.invalidateQueries({ queryKey: ["faces"] });
      await queryClient.invalidateQueries({ queryKey: ["device"] });
      setClearOpen(false);
      setMessage({ tone: "ok", text: "All enrollments removed." });
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setClearing(false);
    }
  };

  const faces = facesQuery.data ?? [];

  return (
    <div>
      <PageHeader
        title="Faces"
        description="Enrolled people the backend can verify. Images never leave the backend without authentication."
        actions={
          isOwner ? (
            <>
              <Button
                variant="secondary"
                icon={Trash2}
                disabled={faces.length === 0}
                onClick={() => setClearOpen(true)}
              >
                Clear all
              </Button>
              <Button
                variant="primary"
                icon={formOpen ? undefined : Plus}
                onClick={() => (formOpen ? closeForm() : setFormOpen(true))}
              >
                {formOpen ? "Close" : "Enroll face"}
              </Button>
            </>
          ) : null
        }
      />

      {message ? (
        <p
          role="status"
          className={
            message.tone === "ok"
              ? "mb-4 flex items-start gap-2 rounded-md border border-ok/30 bg-ok/10 px-3 py-2 text-sm text-ok"
              : "mb-4 flex items-start gap-2 rounded-md border border-alarm/30 bg-alarm/10 px-3 py-2 text-sm text-alarm"
          }
        >
          {message.tone === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {message.text}
        </p>
      ) : null}

      {formOpen && isOwner ? (
        <Card className="mb-4">
          <CardHeader
            title="Enroll a face"
            hint="Upload a clear photo. The backend extracts a 128-number encoding; it is not used for anything else."
          />
          <form onSubmit={submit} className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_180px]">
            <div className="space-y-4">
              <div>
                <label htmlFor="face-name" className="label mb-1.5 block">
                  Person name
                </label>
                <input
                  id="face-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={64}
                  required
                  className="field"
                  placeholder="e.g. Manaal"
                />
              </div>
              <div>
                <label htmlFor="face-file" className="label mb-1.5 block">
                  Image
                </label>
                <input
                  ref={fileInput}
                  id="face-file"
                  type="file"
                  accept="image/jpeg,image/png"
                  onChange={chooseFile}
                  required
                  className="field h-auto py-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-raised file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-text"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" icon={Upload} loading={saving} disabled={!file}>
                  Enroll
                </Button>
                <Button variant="ghost" onClick={closeForm} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-center rounded-md border border-line bg-raised p-2">
              {preview ? (
                <img
                  src={preview}
                  alt="Selected enrollment preview"
                  className="max-h-40 w-full rounded object-contain"
                />
              ) : (
                <p className="px-2 py-6 text-center text-xs text-subtle">Image preview</p>
              )}
            </div>
          </form>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card>
          <CardHeader
            title="Enrolled people"
            hint={`${faces.length} ${faces.length === 1 ? "encoding" : "encodings"} stored`}
          />
          {facesQuery.isLoading ? (
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-52 w-full" />
              ))}
            </div>
          ) : facesQuery.isError ? (
            <ErrorState message={errorText(facesQuery.error)} onRetry={() => void facesQuery.refetch()} />
          ) : faces.length === 0 ? (
            <EmptyState
              icon={ScanFace}
              title="No faces enrolled"
              description={
                isOwner
                  ? "Enroll the first person so the unit can tell residents from strangers."
                  : "The owner has not enrolled anyone yet. Known recognition will report unknown for now."
              }
              action={
                isOwner ? (
                  <Button variant="primary" icon={Plus} onClick={() => setFormOpen(true)}>
                    Enroll first person
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {faces.map((face) => (
                <figure
                  key={face.id}
                  className="overflow-hidden rounded-md border border-line bg-bg"
                >
                  <AuthImage
                    kind="face"
                    id={face.id}
                    alt={`Enrolled face for ${face.name}`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <figcaption className="flex items-start justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{face.name}</p>
                      <p className="text-xs text-muted">Added {formatPktShort(face.created_at)}</p>
                      <p className="mono truncate text-subtle">{face.created_by ?? "—"}</p>
                    </div>
                    {isOwner ? (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(face)}
                        aria-label={`Delete ${face.name}`}
                        title={`Delete ${face.name}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-subtle hover:bg-alarm/10 hover:text-alarm"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </Card>

        <Card className="h-fit">
          <CardHeader title="Better matches" hint="How recognition is tuned" />
          <ul>
            {GUIDANCE.map(([index, title, body]) => (
              <li key={index} className="flex gap-3 border-b border-line px-5 py-3.5 last:border-0">
                <span className="mono w-5 shrink-0 text-subtle">{index}</span>
                <div>
                  <p className="text-sm font-medium">{title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-xs text-subtle">
            Matching tolerance is <span className="mono">FACE_TOLERANCE</span>, default 0.5. Lower is
            stricter.
          </p>
        </Card>
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title={`Delete ${deleteTarget?.name ?? "this face"}?`}
        description="The encoding and stored image are removed. Their next capture will be treated as unknown."
        confirmLabel="Delete face"
        loading={deleting}
        onConfirm={() => void deleteFace()}
        onClose={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        open={clearOpen}
        title="Clear all enrollments?"
        description="Every encoding and image is removed. Known people become unknown until re-enrolled."
        confirmLabel="Clear all"
        loading={clearing}
        onConfirm={() => void clearAll()}
        onClose={() => setClearOpen(false)}
      />
    </div>
  );
}
