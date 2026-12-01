import { farmDateLabel } from '@/lib/farmDate.js';
import RecordInfo from '@/components/shared/RecordInfo';
import RecordWorkspace from '@/components/workspaces/RecordWorkspace';
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { isAdminUser } from "@/lib/roles.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Pencil, Trash2, Building2, Settings2, ImageIcon, Leaf } from "lucide-react";
import Modal from "@/components/shared/Modal";
import PageHeader from "@/components/shared/PageHeader";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import FormField from "@/components/shared/FormField";
import StatusBadge from "@/components/shared/StatusBadge";
import DeleteConfirmDialog from "@/components/shared/DeleteConfirmDialog.jsx";
import RecordActions from "@/components/shared/RecordActions.jsx";
import { useCurrency } from "@/components/shared/CurrencyProvider";
import { getErrorMessage } from "@/lib/errors.js";
import { createPageUrl } from "@/utils";

const normalizeGreenhouseIds = (worker) => {
  if (Array.isArray(worker?.greenhouse_ids)) return worker.greenhouse_ids.filter(Boolean);
  if (worker?.greenhouse_id) return [worker.greenhouse_id];
  return [];
};

const DEFAULT_ROLE_OPTIONS = [
  { key: "farm_manager", name: "Farm Manager" },
  { key: "greenhouse_worker", name: "Greenhouse Worker" },
  { key: "irrigation_tech", name: "Irrigation Tech" },
  { key: "pest_control", name: "Pest Control" },
  { key: "harvester", name: "Harvester" },
  { key: "driver", name: "Driver" },
];

const DEFAULT_ROLE_KEYS = new Set(DEFAULT_ROLE_OPTIONS.map((item) => item.key));
const STATUSES = ["active", "inactive", "on_leave", "terminated"];

const normalizeRoleKey = (value) =>
  String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

const roleLabelFromKey = (value) =>
  String(value || "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const toCatalogRole = (rawRole) => {
  const key = normalizeRoleKey(rawRole?.key || rawRole?.name);
  if (!key) return null;
  return {
    ...rawRole,
    key,
    name: String(rawRole?.name || roleLabelFromKey(key)).trim(),
  };
};

const getWorkerInitials = (name) =>
  String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("") || "?";

const toWorkerListItem = (worker) => {
  const picture = String(worker?.profile_picture || "").trim();
  const safePicture = picture && (picture.startsWith("/") || /^https?:\/\//i.test(picture)) ? picture : null;
  const greenhouseIds = normalizeGreenhouseIds(worker);

  return {
    id: worker?.id || null,
    full_name: worker?.full_name || "",
    role: worker?.role || "",
    phone: worker?.phone || "",
    greenhouse_id: greenhouseIds[0] || null,
    greenhouse_ids: greenhouseIds,
    nursery_assigned: worker?.nursery_assigned === true || worker?.nursery_assigned === "true",
    blocks: worker?.blocks || null,
    hire_date: worker?.hire_date || null,
    status: worker?.status || "active",
    salary: worker?.salary ?? null,
    profile_picture: safePicture,
    has_profile_picture: Boolean(picture),
    created_date: worker?.created_date || null,
    updated_date: worker?.updated_date || null,
  };
};

export default function Workers() {
  const { fmt } = useCurrency();
  const { user } = useAuth();
  const isAdmin = isAdminUser(user);
  const location = useLocation();
  const navigate = useNavigate();
  const [workers, setWorkers] = useState([]);
  const [greenhouses, setGreenhouses] = useState([]);
  const [roleCatalog, setRoleCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [detailWorker, setDetailWorker] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [photoError, setPhotoError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef(null);
  const detailRequestRef = useRef(0);
  const [newRoleName, setNewRoleName] = useState("");
  const [editingRole, setEditingRole] = useState(null);
  const [roleError, setRoleError] = useState("");
  const [savingRole, setSavingRole] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const data = await base44.workers.bootstrap();
      setWorkers(data?.workers || []);
      setGreenhouses(data?.greenhouses || []);
      setRoleCatalog(data?.roles || []);
      setLoadError("");
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to load workers."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const roleOptions = useMemo(() => {
    const optionsMap = new Map(DEFAULT_ROLE_OPTIONS.map((item) => [item.key, item.name]));

    roleCatalog
      .map(toCatalogRole)
      .filter(Boolean)
      .filter((role) => role.status !== "inactive")
      .forEach((role) => {
        optionsMap.set(role.key, role.name);
      });

    return Array.from(optionsMap.entries())
      .map(([key, name]) => ({ key, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [roleCatalog]);

  const customCatalogRoles = useMemo(
    () =>
      roleCatalog
        .map(toCatalogRole)
        .filter(Boolean)
        .filter((role) => !DEFAULT_ROLE_KEYS.has(role.key))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [roleCatalog]
  );

  const roleNameByKey = useMemo(
    () => Object.fromEntries(roleOptions.map((item) => [item.key, item.name])),
    [roleOptions]
  );

  const defaultRoleKey = roleOptions.find((item) => item.key === "greenhouse_worker")?.key || roleOptions[0]?.key || "greenhouse_worker";

  const roleOptionsForForm = useMemo(() => {
    const currentKey = normalizeRoleKey(form.role);
    if (!currentKey || roleOptions.some((item) => item.key === currentKey)) return roleOptions;
    return [{ key: currentKey, name: roleLabelFromKey(form.role) }, ...roleOptions];
  }, [form.role, roleOptions]);

  const roleLabel = (role) => {
    const key = normalizeRoleKey(role);
    if (!key) return "—";
    return roleNameByKey[key] || roleLabelFromKey(key);
  };

  const sortedWorkers = useMemo(
    () => [...workers].sort((a, b) => String(a.full_name || "").localeCompare(String(b.full_name || ""))),
    [workers]
  );

  const openCreate = () => {
    detailRequestRef.current += 1;
    setDetailWorker(null);
    setDetailLoading(false);
    setEditing(null);
    setPhotoError("");
    setError("");
    setForm({
      status: "active",
      role: defaultRoleKey,
      greenhouse_ids: [],
      nursery_assigned: false,
      blocks: "",
      salary: "",
      profile_picture: null,
    });
    setShowModal(true);
  };

  const openEdit = (worker) => {
    detailRequestRef.current += 1;
    setDetailWorker(null);
    setDetailLoading(false);
    setEditing(worker);
    setPhotoError("");
    setError("");
    setForm({
      ...worker,
      greenhouse_ids: normalizeGreenhouseIds(worker),
      nursery_assigned: worker.nursery_assigned === true || worker.nursery_assigned === "true",
      blocks: worker.blocks || "",
      salary: worker.salary ?? "",
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    setError("");
    try {
      const greenhouseIds = Array.isArray(form.greenhouse_ids) ? form.greenhouse_ids.filter(Boolean) : [];
      const payload = {
        ...form,
        role: normalizeRoleKey(form.role) || defaultRoleKey,
        greenhouse_ids: greenhouseIds,
        greenhouse_id: greenhouseIds[0] || null,
        nursery_assigned: !!form.nursery_assigned,
        blocks: String(form.blocks || "").trim() || null,
        salary: form.salary === "" || form.salary == null ? null : Number(form.salary),
      };

      if (Number.isNaN(payload.salary)) payload.salary = null;

      if (editing) {
        const updated = await base44.entities.Worker.update(editing.id, payload);
        setWorkers((prev) => prev.map((worker) => (worker.id === editing.id ? toWorkerListItem(updated) : worker)));
      } else {
        const created = await base44.entities.Worker.create(payload);
        setWorkers((prev) => [...prev, toWorkerListItem(created)]);
      }

      setShowModal(false);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save worker."));
    }
  };

  const handleDelete = async () => {
    if (!deleteDialog) return;

    setDeleting(true);
    try {
      if (deleteDialog.kind === "worker") {
        await base44.entities.Worker.delete(deleteDialog.item.id);
        setWorkers((prev) => prev.filter((worker) => worker.id !== deleteDialog.item.id));
        if (detailWorker?.id === deleteDialog.item.id) {
          detailRequestRef.current += 1;
          setDetailWorker(null);
          setDetailLoading(false);
        }
      } else {
        const role = deleteDialog.item;
        const inUse = workers.some((worker) => normalizeRoleKey(worker.role) === role.key);
        if (inUse) {
          setRoleError("This role is currently assigned to one or more workers. Reassign them first.");
          setDeleteDialog(null);
          return;
        }

        await base44.entities.WorkerRole.delete(role.id);
        setRoleCatalog((prev) => prev.filter((item) => item.id !== role.id));
        if (editingRole?.id === role.id) {
          setEditingRole(null);
          setNewRoleName("");
        }
      }

      setDeleteDialog(null);
    } catch (err) {
      const fallback = deleteDialog.kind === "worker" ? "Failed to delete worker." : "Failed to delete worker role.";
      if (deleteDialog.kind === "worker") {
        setLoadError(getErrorMessage(err, fallback));
      } else {
        setRoleError(getErrorMessage(err, fallback));
      }
    } finally {
      setDeleting(false);
    }
  };

  const openRoleManager = () => {
    setRoleError("");
    setNewRoleName("");
    setEditingRole(null);
    setShowRoleModal(true);
  };

  useEffect(() => {
    const settingsPanel = new URLSearchParams(location.search).get("settings");
    if (settingsPanel !== "roles" || loading || showRoleModal || !isAdmin) return;
    openRoleManager();
    navigate(createPageUrl("Workers"), { replace: true });
  }, [isAdmin, loading, location.search, navigate, showRoleModal]);

  const openEditRole = (role) => {
    setEditingRole(role);
    setNewRoleName(role.name || "");
    setRoleError("");
  };

  const handleSaveRole = async () => {
    const name = String(newRoleName || "").trim();
    const key = editingRole?.key || normalizeRoleKey(name);
    if (!key) {
      setRoleError("Role name must contain letters or numbers.");
      return;
    }

    if (roleOptions.some((item) => item.key === key && key !== editingRole?.key)) {
      setRoleError("This role already exists.");
      return;
    }

    setRoleError("");
    setSavingRole(true);
    try {
      if (editingRole) {
        const updated = await base44.entities.WorkerRole.update(editingRole.id, {
          ...editingRole,
          name,
        });
        setRoleCatalog((prev) => prev.map((item) => (item.id === editingRole.id ? updated : item)));
      } else {
        const created = await base44.entities.WorkerRole.create({
          key,
          name,
          status: "active",
        });
        setRoleCatalog((prev) => [...prev, created]);
      }
      setEditingRole(null);
      setNewRoleName("");
    } catch (err) {
      setRoleError(getErrorMessage(err, `Failed to ${editingRole ? "update" : "create"} worker role.`));
    } finally {
      setSavingRole(false);
    }
  };

  const openPhotoPicker = () => {
    if (!uploadingPhoto) photoInputRef.current?.click();
  };

  const handleProfilePictureUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoError("");
    if (!file.type.startsWith("image/")) {
      setPhotoError("Please choose a valid image file.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError("Image must be under 2MB.");
      return;
    }

    try {
      setUploadingPhoto(true);
      const upload = await base44.integrations.Core.UploadFile({ file });
      if (!upload?.file_url) {
        throw new Error("Photo upload did not return a file URL.");
      }
      setForm((prev) => ({ ...prev, profile_picture: upload.file_url }));
    } catch (_error) {
      setPhotoError("Photo upload failed. Please try again.");
    } finally {
      setUploadingPhoto(false);
      if (e.target) e.target.value = "";
    }
  };

  const openDetail = async (worker) => {
    const requestId = detailRequestRef.current + 1;
    detailRequestRef.current = requestId;
    setDetailWorker(worker);
    setDetailLoading(true);
    try {
      const detail = await base44.entities.Worker.get(worker.id);
      if (detailRequestRef.current !== requestId) return;
      setDetailWorker(detail);
      setLoadError("");
    } catch (err) {
      if (detailRequestRef.current !== requestId) return;
      setLoadError(getErrorMessage(err, "Failed to load worker details."));
    } finally {
      if (detailRequestRef.current === requestId) {
        setDetailLoading(false);
      }
    }
  };

  const ghName = (id) => greenhouses.find((g) => g.id === id)?.code || null;

  const assignmentLabel = (worker) => {
    const parts = [];
    const ids = normalizeGreenhouseIds(worker);
    const ghCodes = ids.map(ghName).filter(Boolean);
    if (ghCodes.length > 0) parts.push(ghCodes.join(", "));
    if (worker.nursery_assigned) parts.push("Nursery");
    return parts.length > 0 ? parts.join(" · ") : "Not assigned";
  };

  const totalSalary = workers.filter((worker) => worker.status === "active").reduce((sum, worker) => sum + (worker.salary || 0), 0);

  return (
    <div className="p-4 md:p-6 space-y-5">
      <PageHeader loading={loading}
        title="Workers"
        subtitle={
          isAdmin
            ? `${workers.filter((worker) => worker.status === "active").length} active · Monthly payroll: ${fmt(totalSalary)}`
            : `${workers.filter((worker) => worker.status === "active").length} active workers`
        }
        actions={
          <>
            {isAdmin && (
              <Button variant="outline" onClick={openRoleManager} size="sm">
                <Settings2 className="w-4 h-4 mr-1" /> Manage Roles
              </Button>
            )}
            <Button onClick={openCreate} size="sm">
              <Plus className="w-4 h-4 mr-1" /> Add Worker
            </Button>
          </>
        }
      />

      <ErrorBanner message={loadError} onRetry={load} />

      <RecordWorkspace data={sortedWorkers} loading={loading} error={loadError} onInspect={openDetail} columns={[
        {key:'full_name',label:'Name',render:(_,row)=><button className="text-left" onClick={()=>openDetail(row)}>{row.full_name}</button>},
        {key:'role',label:'Role',render:value=>roleLabel(value)},
        {key:'assignments',label:'Assignment',render:(_,row)=>assignmentLabel(row)},
        {key:'phone',label:'Phone',render:value=>value||'Not recorded'},
        ...(isAdmin?[{key:'salary',label:'Monthly salary',render:value=>value==null?'Not recorded':fmt(value)}]:[]),
        {key:'status',label:'Status',render:value=><StatusBadge status={value} />},
      ]} />

      <Modal formValue={form} open={showModal} title={editing ? "Edit Worker" : "Add Worker"} onClose={() => setShowModal(false)}>
        <div className="space-y-3">
          <div className="flex items-center gap-3 pb-2 border-b border-border">
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleProfilePictureUpload}
              className="hidden"
            />

            <button
              type="button"
              aria-label="Choose worker profile photo"
              onClick={openPhotoPicker}
              className="relative w-24 h-20 rounded-xl bg-primary/10 flex items-center justify-center overflow-hidden ring-2 ring-border hover:ring-primary/40 transition-all"
            >
              {form.profile_picture ? (
                <img src={form.profile_picture} alt={form.full_name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-primary/10 flex items-center justify-center text-primary">
                  <ImageIcon className="w-6 h-6" />
                </div>
              )}
            </button>

            <div className="flex-1">
              <div className="text-sm font-medium text-foreground">Profile Photo</div>
              <div className="text-xs text-muted-foreground">Add a clear photo to help your team identify this worker.</div>
              <div className="flex items-center gap-2 mt-2">
                <Button type="button" variant="outline" size="sm" onClick={openPhotoPicker} disabled={uploadingPhoto}>
                  {uploadingPhoto ? "Uploading..." : form.profile_picture ? "Change Photo" : "Upload Photo"}
                </Button>
                {form.profile_picture && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-danger hover:text-danger"
                    disabled={uploadingPhoto}
                    onClick={() => setForm((prev) => ({ ...prev, profile_picture: null }))}
                  >
                    Remove
                  </Button>
                )}
              </div>
              {photoError && <div className="text-xs text-danger mt-1">{photoError}</div>}
            </div>
          </div>

          <FormField label="Full Name" required>
            <Input placeholder="Enter worker's full name" value={form.full_name || ""} onChange={(e) => setForm((prev) => ({ ...prev, full_name: e.target.value }))} />
          </FormField>

          <FormField label="Role" required>
            <Select value={normalizeRoleKey(form.role) || defaultRoleKey} onValueChange={(value) => setForm((prev) => ({ ...prev, role: value }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                {roleOptionsForForm.map((role) => (
                  <SelectItem key={role.key} value={role.key}>
                    {role.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>

          <FormField label="Phone Number">
            <Input placeholder="+234..." value={form.phone || ""} onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))} />
          </FormField>

          <div className="rounded-xl border border-border p-4 space-y-3">
            <div className="text-sm font-semibold text-foreground">Assignments <span className="text-xs font-normal text-muted-foreground">(optional)</span></div>

            {greenhouses.length > 0 && (
              <div>
                <div className="text-xs text-muted-foreground mb-2">Greenhouses</div>
                <div className="grid grid-cols-2 gap-2">
                  {greenhouses.map((gh) => {
                    const checked = (form.greenhouse_ids || []).includes(gh.id);
                    return (
                      <label key={gh.id} className="flex items-center gap-2 cursor-pointer rounded-lg border border-border px-3 py-2 hover:bg-muted/50 transition-colors">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => setForm((prev) => {
                            const ids = prev.greenhouse_ids || [];
                            return {
                              ...prev,
                              greenhouse_ids: e.target.checked ? [...ids, gh.id] : ids.filter((id) => id !== gh.id),
                            };
                          })}
                          className="rounded"
                        />
                        <span className="text-sm font-medium">{gh.code}</span>
                        {gh.name && <span className="text-xs text-muted-foreground truncate">{gh.name}</span>}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <div className="text-xs text-muted-foreground mb-2">Nursery</div>
              <label className="flex items-center gap-2 cursor-pointer rounded-lg border border-border px-3 py-2 hover:bg-muted/50 transition-colors w-fit">
                <input
                  type="checkbox"
                  checked={!!form.nursery_assigned}
                  onChange={(e) => setForm((prev) => ({ ...prev, nursery_assigned: e.target.checked }))}
                  className="rounded"
                />
                <span className="text-sm font-medium">Assigned to Nursery</span>
              </label>
            </div>

            <div>
              <div className="text-xs text-muted-foreground mb-1">Blocks <span className="text-muted-foreground/60">(optional)</span></div>
              <Input
                aria-label="Assigned blocks"
                placeholder="e.g. Block A, Block B"
                value={form.blocks || ""}
                onChange={(e) => setForm((prev) => ({ ...prev, blocks: e.target.value }))}
              />
            </div>
          </div>

          {isAdmin && (
            <FormField label="Monthly Salary (NGN)">
              <Input
                type="number"
                placeholder="80000"
                value={form.salary ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, salary: e.target.value }))}
              />
            </FormField>
          )}

          <FormField label="Hire Date">
            <Input type="date" value={form.hire_date || ""} onChange={(e) => setForm((prev) => ({ ...prev, hire_date: e.target.value }))} />
          </FormField>

          <FormField label="Status">
            <Select value={form.status || "active"} onValueChange={(value) => setForm((prev) => ({ ...prev, status: value }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>{STATUSES.map((status) => <SelectItem key={status} value={status}>{roleLabelFromKey(status)}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>

          <FormField label="Notes">
            <Input placeholder="Optional notes..." value={form.notes || ""} onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))} />
          </FormField>
          {error ? <div className="bg-danger/10 text-danger text-sm rounded-lg px-4 py-2">{error}</div> : null}
          <div className="flex gap-2 justify-end pt-2">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={!String(form.full_name || "").trim()}>
              Save
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!detailWorker}
        title="Worker Details"
        onClose={() => {
          detailRequestRef.current += 1;
          setDetailLoading(false);
          setDetailWorker(null);
        }}
        size="lg"
      >
        {detailWorker ? (
          <div className="space-y-5">
            {detailLoading ? (
              <div className="rounded-xl border border-border bg-muted/30 px-4 py-2 text-sm text-muted-foreground">
                Loading full worker record...
              </div>
            ) : null}
            <div className="rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex flex-col gap-4 md:flex-row md:items-center">
                <div className="h-28 w-28 flex-shrink-0 overflow-hidden rounded-xl border border-border bg-primary/10">
                  {detailWorker.profile_picture ? (
                    <img src={detailWorker.profile_picture} alt={detailWorker.full_name} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-3xl font-bold text-primary">
                      {getWorkerInitials(detailWorker.full_name)}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-2xl font-bold text-foreground">{detailWorker.full_name}</h3>
                    <StatusBadge status={detailWorker.status} size="md" />
                  </div>
                  <div className="mt-1 text-sm font-medium text-muted-foreground">{roleLabel(detailWorker.role)}</div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                    {normalizeGreenhouseIds(detailWorker).map((id) => (
                      <span key={id} className="rounded-full border border-border bg-card px-2.5 py-1">
                        <Building2 className="w-3 h-3 inline mr-1" />{ghName(id) || id}
                      </span>
                    ))}
                    {detailWorker.nursery_assigned && (
                      <span className="rounded-full border border-border bg-card px-2.5 py-1">
                        <Leaf className="w-3 h-3 inline mr-1" />Nursery
                      </span>
                    )}
                    {!normalizeGreenhouseIds(detailWorker).length && !detailWorker.nursery_assigned && (
                      <span className="rounded-full border border-border bg-card px-2.5 py-1">No assignments</span>
                    )}
                    {detailWorker.phone&&<span className="rounded-full border border-border bg-card px-2.5 py-1">{detailWorker.phone}</span>}
                  </div>
                </div>
              </div>
            </div>

            <RecordInfo fields={[
              {label:'Phone number',value:detailWorker.phone},{label:'Assigned houses',value:normalizeGreenhouseIds(detailWorker).map(id=>ghName(id)).filter(Boolean).join(', ')},
              {label:'Nursery / blocks',value:[detailWorker.nursery_assigned?'Nursery':null,detailWorker.blocks].filter(Boolean).join(' · ')},{label:'Hire date',value:detailWorker.hire_date && farmDateLabel(detailWorker.hire_date)},
              {label:'Monthly salary',value:isAdmin&&detailWorker.salary!=null?`${fmt(detailWorker.salary)}/mo`:null},{label:'Notes',value:detailWorker.notes}
            ]} />

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setDetailWorker(null)}>
                Close
              </Button>
              <Button
                variant="outline"
                disabled={detailLoading}
                onClick={() => {
                  setDetailWorker(null);
                  openEdit(detailWorker);
                }}
              >
                <Pencil className="w-4 h-4 mr-1" />
                Edit Worker
              </Button>
              <Button
                variant="destructive"
                disabled={detailLoading}
                onClick={() => setDeleteDialog({ kind: "worker", item: detailWorker })}
              >
                <Trash2 className="w-4 h-4 mr-1" />
                Delete Worker
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal formValue={newRoleName} isEditing={Boolean(editingRole)} editKey={editingRole?.id} open={showRoleModal && isAdmin} title="Manage Worker Roles" onClose={() => setShowRoleModal(false)}>
        <div className="space-y-4">
          {roleError && <div className="text-sm rounded-lg px-3 py-2 bg-danger/10 text-danger">{roleError}</div>}
          <div className="flex gap-2">
            <FormField label="Role name" className="flex-1"><Input placeholder="e.g. Quality Supervisor" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} /></FormField>
            {editingRole ? (
              <Button variant="outline" onClick={() => { setEditingRole(null); setNewRoleName(""); setRoleError(""); }}>
                Cancel
              </Button>
            ) : null}
            <Button onClick={handleSaveRole} disabled={savingRole || !String(newRoleName || "").trim()}>
              {savingRole ? "Saving..." : editingRole ? "Save Role" : "Create Role"}
            </Button>
          </div>

          <div className="rounded-xl border border-border divide-y divide-border">
            {DEFAULT_ROLE_OPTIONS.map((role) => (
              <div key={role.key} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-medium text-foreground">{role.name}</div>
                  <div className="text-xs text-muted-foreground">System role</div>
                </div>
              </div>
            ))}

            {customCatalogRoles.length === 0 ? (
              <div className="px-4 py-3 text-xs text-muted-foreground">No custom roles yet.</div>
            ) : (
              customCatalogRoles.map((role) => (
                <div key={role.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-foreground">{role.name}</div>
                    <div className="text-xs text-muted-foreground">Custom role</div>
                  </div>
                  <RecordActions
                    onEdit={() => openEditRole(role)}
                    onDelete={() => setDeleteDialog({ kind: "role", item: role })}
                    ariaLabel={`Actions for ${role.name}`}
                  />
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      <DeleteConfirmDialog
        open={!!deleteDialog}
        onOpenChange={(open) => {
          if (!open) setDeleteDialog(null);
        }}
        title={deleteDialog?.kind === "role" ? "Delete this worker role?" : "Delete this worker?"}
        description={
          deleteDialog?.kind === "role"
            ? "This custom worker role will be removed from the role catalog. Reassign any workers using it first."
            : "This worker record will be removed from the app. This action cannot be undone."
        }
        confirmLabel={deleteDialog?.kind === "role" ? "Delete Role" : "Delete Worker"}
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
