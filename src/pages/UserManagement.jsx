import { farmDateLabel } from '@/lib/farmDate.js';
import RecordWorkspace from '@/components/workspaces/RecordWorkspace';
import FormField from "@/components/shared/FormField";
import * as RadioGroup from "@radix-ui/react-radio-group";
import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserPlus, Shield, User, Eye, EyeOff } from "lucide-react";
import PageHeader from "@/components/shared/PageHeader";
import Modal from "@/components/shared/Modal";
import DeleteConfirmDialog from "@/components/shared/DeleteConfirmDialog.jsx";
import ErrorBanner from "@/components/shared/ErrorBanner.jsx";
import RecordActions from "@/components/shared/RecordActions.jsx";
import { getErrorMessage } from "@/lib/errors.js";
import { createPageUrl } from "@/utils";

const roleColors = {
  admin: "bg-primary/10 text-primary border-primary/20",
  farm_manager: "bg-muted text-muted-foreground border-border",
};

const roleLabels = {
  admin: "Admin",
  farm_manager: "Farm Manager",
};

const defaultUserForm = {
  full_name: "",
  email: "",
  password: "",
  role: "farm_manager",
};

export default function UserManagement() {
  const location = useLocation();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [inspectionRecord,setInspectionRecord] = useState(null);
  const [userForm, setUserForm] = useState(defaultUserForm);
  const [savingUser, setSavingUser] = useState(false);
  const [formError, setFormError] = useState("");
  const [currentUser, setCurrentUser] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [deleteUser, setDeleteUser] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState("");

  const load = async () => {
    try {
      setLoading(true);
      const [u, me] = await Promise.all([base44.entities.User.list(), base44.auth.me()]);
      setUsers(u);
      setCurrentUser(me);
      setLoadError("");
    } catch (error) {
      setLoadError(getErrorMessage(error, "Failed to load users."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    const id = new URLSearchParams(location.search).get('user');
    const record = id && users.find(item=>item.id===id);
    if(!record)return;
    setInspectionRecord(record);
    navigate(createPageUrl('UserManagement'), {replace:true});
  }, [location.search, navigate, users]);

  const openCreateModal = () => {
    setEditingUser(null);
    setUserForm(defaultUserForm);
    setFormError("");
    setShowPassword(false);
    setShowUserModal(true);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setUserForm({
      full_name: user.full_name || "",
      email: user.email || "",
      password: "",
      role: user.role || "farm_manager",
    });
    setFormError("");
    setShowPassword(false);
    setShowUserModal(true);
  };

  const closeUserModal = () => {
    setShowUserModal(false);
    setEditingUser(null);
    setUserForm(defaultUserForm);
    setFormError("");
    setShowPassword(false);
  };

  const handleSaveUser = async () => {
    if (!userForm.email) return;
    if (!editingUser && !userForm.password) return;
    if (userForm.password && userForm.password.length < 8) {
      setFormError("Password must be at least 8 characters.");
      return;
    }

    setSavingUser(true);
    setFormError("");
    try {
      if (editingUser) {
        await base44.entities.User.update(editingUser.id, {
          full_name: userForm.full_name || null,
          email: userForm.email,
          role: userForm.role,
          ...(userForm.password ? { password: userForm.password } : {}),
        });
      } else {
        await base44.users.createUser({
          full_name: userForm.full_name || null,
          email: userForm.email,
          password: userForm.password,
          role: userForm.role,
        });
      }
      closeUserModal();
      await load();
    } catch (error) {
      setFormError(error?.message || `Failed to ${editingUser ? "update" : "create"} user.`);
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;
    setDeleting(true);
    try {
      await base44.entities.User.delete(deleteUser.id);
      setDeleteUser(null);
      if (editingUser?.id === deleteUser.id) {
        closeUserModal();
      }
      await load();
    } catch (error) {
      setLoadError(getErrorMessage(error, "Failed to delete user."));
    } finally {
      setDeleting(false);
    }
  };

  const handleProfilePictureUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !currentUser) return;

    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      await base44.auth.updateMe({ profile_picture: file_url });
      setCurrentUser((prev) => (prev ? { ...prev, profile_picture: file_url } : null));
      setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, profile_picture: file_url } : u)));
      setLoadError("");
    } catch (error) {
      setLoadError(getErrorMessage(error, "Failed to update profile picture."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-5">
      <PageHeader loading={loading}
        title="User Management"
        subtitle={`${users.length} user${users.length !== 1 ? "s" : ""} in the app`}
        actions={
          <Button size="sm" onClick={openCreateModal}>
            <UserPlus className="w-4 h-4 mr-1" />
            Create User
          </Button>
        }
      />

      <ErrorBanner message={loadError} onRetry={load} />

      <RecordWorkspace inspectRecord={inspectionRecord} data={users} loading={loading} error={loadError} onRowClick={openEditModal} columns={[
        {key:'full_name',label:'Name',render:(_,row)=>row.full_name||row.email},
        {key:'email',label:'Email'},
        {key:'role',label:'Role',render:value=>roleLabels[value]||roleLabels.farm_manager},
        {key:'created_date',label:'Joined',render:value=>value?farmDateLabel(value):'Not recorded'},
        {key:'actions',label:'Actions',render:(_,row)=><RecordActions onEdit={()=>openEditModal(row)} onDelete={currentUser?.id===row.id?undefined:()=>setDeleteUser(row)} ariaLabel={`Actions for ${row.full_name||row.email}`} />},
      ]} />

      {showUserModal && (
        <Modal formValue={userForm} open={showUserModal} title={editingUser ? "Edit User" : "Create User"} onClose={closeUserModal}>
          <div className="space-y-4">
            {editingUser?.id===currentUser?.id&&<label className="block text-sm text-primary cursor-pointer">{uploading?'Uploading…':'Update profile photo'}<Input aria-label="Upload your profile photo" type="file" accept="image/*" onChange={handleProfilePictureUpload} disabled={uploading} /></label>}
            {formError && (
              <div className="text-sm rounded-lg px-3 py-2 bg-danger/10 text-danger">
                {formError}
              </div>
            )}

            <FormField label="Full name">
              <Input
                placeholder="Jane Doe"
                value={userForm.full_name}
                onChange={(e) => setUserForm((f) => ({ ...f, full_name: e.target.value }))}
              />
            </FormField>

            <FormField label="Email address" required>
              <Input
                type="email"
                placeholder="manager@farm.com"
                value={userForm.email}
                onChange={(e) => setUserForm((f) => ({ ...f, email: e.target.value }))}
              />
            </FormField>

            <FormField label={editingUser ? "New password" : "Password"} required={!editingUser}>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder={editingUser ? "Leave blank to keep current password" : "Minimum 8 characters"}
                  value={userForm.password}
                  onChange={(e) => setUserForm((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="new-password"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring rounded-sm"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </FormField>

            <FormField label="Role">
              <RadioGroup.Root aria-label="Account role" value={userForm.role} onValueChange={role => setUserForm(f=>({...f,role}))} className="grid grid-cols-2 gap-3">
                <RadioGroup.Item value="farm_manager"
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    userForm.role === "farm_manager" ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <User className="w-4 h-4 mb-1 text-muted-foreground" />
                  <div className="font-semibold text-sm">Farm Manager</div>
                  <div className="text-xs text-muted-foreground">Can manage farm operations data</div>
                </RadioGroup.Item>
                <RadioGroup.Item value="admin"
                  className={`p-3 rounded-xl border-2 text-left transition-all ${
                    userForm.role === "admin" ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <Shield className="w-4 h-4 mb-1 text-primary" />
                  <div className="font-semibold text-sm">Admin</div>
                  <div className="text-xs text-muted-foreground">Full access and user management</div>
                </RadioGroup.Item>
              </RadioGroup.Root>
            </FormField>

            <div className="flex gap-2 justify-end pt-1">
              <Button variant="outline" onClick={closeUserModal}>
                Cancel
              </Button>
              <Button
                onClick={handleSaveUser}
                disabled={!userForm.email || (!editingUser && !userForm.password) || savingUser}
              >
                <UserPlus className="w-4 h-4 mr-1" />
                {savingUser ? "Saving..." : editingUser ? "Save Changes" : "Create User"}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      <DeleteConfirmDialog
        open={!!deleteUser}
        onOpenChange={(open) => {
          if (!open) setDeleteUser(null);
        }}
        title="Delete this user?"
        description="This user account will be removed from the app. This action cannot be undone."
        confirmLabel="Delete User"
        loading={deleting}
        onConfirm={handleDeleteUser}
      />
    </div>
  );
}
