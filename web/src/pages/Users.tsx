import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  UserPlus,
  XCircle,
} from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";

import { ConfirmDialog } from "../components/ConfirmDialog";
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  PageHeader,
  Pill,
  Skeleton,
} from "../components/ui";
import { useAuth } from "../hooks/useAuth";
import { api } from "../lib/api";
import { errorText } from "../lib/errors";
import { formatPktShort } from "../lib/format";
import type { Role, User } from "../lib/types";

export default function Users() {
  const { auth } = useAuth();
  const queryClient = useQueryClient();
  const usersQuery = useQuery({ queryKey: ["users"], queryFn: api.users });

  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<User | null>(null);
  const [deactivating, setDeactivating] = useState(false);

  const users = usersQuery.data ?? [];

  const createUser = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await api.createUser(email.trim(), password, role);
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setMessage({ tone: "ok", text: `${email.trim()} created as ${role}.` });
      setEmail("");
      setPassword("");
      setRole("viewer");
      setFormOpen(false);
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setSaving(false);
    }
  };

  const changeRole = async (user: User, nextRole: Role) => {
    setBusyId(user.id);
    setMessage(null);
    try {
      await api.updateUser(user.id, { role: nextRole });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setMessage({ tone: "ok", text: `${user.email} is now ${nextRole}.` });
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setBusyId(null);
    }
  };

  const activate = async (user: User) => {
    setBusyId(user.id);
    setMessage(null);
    try {
      await api.updateUser(user.id, { is_active: true });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setMessage({ tone: "ok", text: `${user.email} reactivated.` });
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setBusyId(null);
    }
  };

  const deactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      await api.updateUser(deactivateTarget.id, { is_active: false });
      await queryClient.invalidateQueries({ queryKey: ["users"] });
      setMessage({ tone: "ok", text: `${deactivateTarget.email} deactivated.` });
      setDeactivateTarget(null);
    } catch (error) {
      setMessage({ tone: "error", text: errorText(error) });
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Team"
        description="Owner and viewer accounts. Owners can control the device, enroll faces, label events, and manage accounts."
        actions={
          <Button
            variant="primary"
            icon={formOpen ? undefined : UserPlus}
            onClick={() => setFormOpen((value) => !value)}
          >
            {formOpen ? "Close" : "Add account"}
          </Button>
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

      {formOpen ? (
        <Card className="mb-4">
          <CardHeader title="Add account" hint="Passwords are hashed with pbkdf2_sha256." />
          <form onSubmit={createUser} className="grid gap-4 p-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_140px_auto] md:items-end">
            <div>
              <label htmlFor="new-email" className="label mb-1.5 block">
                Email
              </label>
              <input
                id="new-email"
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="field"
                placeholder="person@example.com"
              />
            </div>
            <div>
              <label htmlFor="new-password" className="label mb-1.5 block">
                Password
              </label>
              <input
                id="new-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="field"
                placeholder="At least 8 characters"
              />
            </div>
            <div>
              <label htmlFor="new-role" className="label mb-1.5 block">
                Role
              </label>
              <select
                id="new-role"
                value={role}
                onChange={(event: ChangeEvent<HTMLSelectElement>) => setRole(event.target.value as Role)}
                className="field"
              >
                <option value="viewer">Viewer</option>
                <option value="owner">Owner</option>
              </select>
            </div>
            <Button type="submit" variant="primary" loading={saving}>
              Create
            </Button>
          </form>
        </Card>
      ) : null}

      <Card>
        <CardHeader title="Accounts" hint={`${users.length} ${users.length === 1 ? "account" : "accounts"}`} />
        {usersQuery.isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full" />
            ))}
          </div>
        ) : usersQuery.isError ? (
          <ErrorState message={errorText(usersQuery.error)} onRetry={() => void usersQuery.refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-sm">
              <caption className="sr-only">Sentinel accounts</caption>
              <thead>
                <tr className="border-b border-line bg-raised text-left">
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Email</th>
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Role</th>
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Status</th>
                  <th scope="col" className="label px-4 py-2.5 font-semibold">Created</th>
                  <th scope="col" className="px-4 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => {
                  const isSelf = auth?.email === user.email;
                  const busy = busyId === user.id;
                  return (
                    <tr key={user.id} className="table-row h-14">
                      <td className="px-4 py-2">
                        <p className="font-medium">{user.email}</p>
                        {isSelf ? <p className="text-xs text-subtle">You</p> : null}
                      </td>
                      <td className="px-4 py-2">
                        <label className="sr-only" htmlFor={`role-${user.id}`}>
                          Role for {user.email}
                        </label>
                        <select
                          id={`role-${user.id}`}
                          value={user.role}
                          disabled={isSelf || busy}
                          onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                            void changeRole(user, event.target.value as Role)
                          }
                          className="field h-9 w-32 text-xs"
                        >
                          <option value="owner">Owner</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      </td>
                      <td className="px-4 py-2">
                        {user.is_active ? (
                          <Pill tone="ok" icon={CheckCircle2}>
                            Active
                          </Pill>
                        ) : (
                          <Pill tone="offline" icon={XCircle}>
                            Inactive
                          </Pill>
                        )}
                      </td>
                      <td className="num whitespace-nowrap px-4 py-2 text-muted">
                        {formatPktShort(user.created_at)}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {user.is_active ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={isSelf || busy}
                            onClick={() => setDeactivateTarget(user)}
                          >
                            Deactivate
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={busy}
                            onClick={() => void activate(user)}
                          >
                            Activate
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ConfirmDialog
        open={deactivateTarget !== null}
        title={`Deactivate ${deactivateTarget?.email ?? "this account"}?`}
        description="They are signed out on the next request and cannot sign in until reactivated. Existing events stay intact."
        confirmLabel="Deactivate"
        loading={deactivating}
        onConfirm={() => void deactivate()}
        onClose={() => setDeactivateTarget(null)}
      />
    </div>
  );
}
