"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import { DataTable } from "@/components/ui/data-table";
import { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/button";
import { Modal, ModalHeader } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useStoreNavigation } from "@/hooks/store-navigation";
import { useNavContext } from "@/contexts/NavContext";
import { NavActionButton } from "@/components/modules/navbar/Navbar";
import { Mail, Trash2, Edit2, UserPlus, Users } from "lucide-react";
import { toast } from "@/utils/toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { useDispatch, useSelector } from "react-redux";
import {
  inviteStoreUserThunk,
  fetchAccessorsListThunk,
  removeStoreAccessorThunk,
  selectCurrentStoreState,
  updateStoreAccessorRoleThunk,
} from "@/store/features/currentStoreSlice";
import { StoreAccessorDto } from "@/types/dto/storeDto";
import { Badge } from "@/components/ui/badge";
import { RoleBadgeVarient } from "@/constants/storeUserRole";
import { SearchInput } from "@/components/ui/search-input";
import { getTableSearchDebounceTime } from "@/utils/get-debounce";
import { createIndex, search, SearchRule } from "@/utils/genericSearch";
import { TabContent } from "@/components/ui/tabs";

const ROLES = [
  { key: "MANAGER", value: "Manager" },
  { key: "EMPLOYEE", value: "Employee" },
];

const StoreUserActions = ({ row }: { row: StoreAccessorDto }) => {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const isOwner = row.role === "OWNER";

  return (
    <div className="flex justify-end gap-2">
      <Button
        variant="outline"
        className="p-2"
        tooltip="Edit role"
        disabled={isOwner}
        onClick={() => setEditOpen(true)}
      >
        <Edit2 className="w-4 h-4 text-muted-foreground" />
      </Button>
      <Button
        variant="danger"
        className="p-2"
        tooltip="Remove access"
        disabled={isOwner}
        onClick={() => setDeleteOpen(true)}
      >
        <Trash2 className="w-4 h-4" />
      </Button>

      <UserRoleEditModal
        openState={editOpen}
        userData={row}
        onClose={() => setEditOpen(false)}
      />

      <UserDeleteModal
        openState={deleteOpen}
        userData={row}
        onClose={() => setDeleteOpen(false)}
      />
    </div>
  );
};

export const AccessControlSettingsComponent = () => {
  const { storeId } = useStoreNavigation();
  const { setActionButtons } = useNavContext();
  const dispatch = useDispatch();
  const {
    data: { accessorsList },
    accessorsStatus,
  } = useSelector(selectCurrentStoreState);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const debounceCtx = useRef({ lastInputAt: 0, lastValueLength: 0 });

  useEffect(() => {
    dispatch(fetchAccessorsListThunk(storeId));
  }, [storeId, dispatch]);

  // Debounce search input
  useEffect(() => {
    const delay = getTableSearchDebounceTime(searchTerm, debounceCtx.current);
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, delay);

    return () => clearTimeout(timer);
  }, [searchTerm]);

  const searchRules = useMemo<SearchRule<StoreAccessorDto>[]>(
    () => [
      { field: "userName", priority: 10, mode: "prefix" },
      { field: "userName", priority: 5, mode: "substring" },
      { field: "email", priority: 8, mode: "prefix" },
      { field: "email", priority: 4, mode: "substring" },
    ],
    [],
  );

  const searchIndex = useMemo(
    () => createIndex(accessorsList, searchRules),
    [accessorsList, searchRules],
  );

  const filteredAccessors = useMemo(() => {
    if (!debouncedSearchTerm.trim()) {
      return accessorsList;
    }
    return search(searchIndex, debouncedSearchTerm, accessorsList.length);
  }, [accessorsList, searchIndex, debouncedSearchTerm]);

  useEffect(() => {
    setActionButtons(
      <NavActionButton onClick={() => setIsAddModalOpen(true)}>
        <UserPlus size={15} />
        New invite
      </NavActionButton>,
    );
    return () => setActionButtons(null);
  }, [setActionButtons]);

  const columns = useMemo<ColumnDef<StoreAccessorDto>[]>(
    () => [
      {
        header: "User",
        cell: ({ row }) => (
          <div className="flex items-center gap-3">
            <span className="font-medium text-foreground">
              {row.original.userName}
            </span>
          </div>
        ),
      },
      {
        header: "Email",
        cell: ({ row }) => (
          <div className="flex items-center gap-2 text-muted-foreground">
            <Mail className="w-4 h-4" />
            {row.original.email}
          </div>
        ),
      },
      {
        header: "Role",
        cell: ({ row }) => (
          <Badge variant={RoleBadgeVarient[row.original.role]}>
            {row.original.role}
          </Badge>
        ),
        meta: { className: "text-center" },
      },
      {
        id: "actions",
        header: "Actions",
        meta: { className: "text-right" },
        cell: ({ row }) => StoreUserActions({ row: row.original }),
      },
    ],
    [],
  );

  const isLoading = accessorsStatus === "loading";

  return (
    <TabContent tabId="access-control" className="space-y-4">
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <div className="w-full lg:w-72 xl:w-80">
          <SearchInput
            placeholder="Search by email or name..."
            value={searchTerm}
            onValueChange={(val) => setSearchTerm(val)}
            className="w-full"
          />
        </div>

        <div className="flex items-center gap-2.5 justify-end">
          <Button
            onClick={() => setIsAddModalOpen(true)}
            className="gap-1.5 whitespace-nowrap"
          >
            <UserPlus size={16} />
            Invite new user
          </Button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredAccessors}
        isLoading={isLoading}
        emptyState={
          debouncedSearchTerm ? (
            <EmptyState
              title="No users found"
              description="No users matched your search criteria."
              icon={<Users />}
            />
          ) : (
            <EmptyState
              title="No users found"
              description="Start by adding a user to your store."
              icon={<Users />}
            />
          )
        }
      />

      <UserInviteModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
      />
    </TabContent>
  );
};

const UserInviteModal = ({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) => {
  const { storeId } = useStoreNavigation();
  const dispatch = useDispatch();
  const { accessorAddStatus } = useSelector(selectCurrentStoreState);
  const [formData, setFormData] = useState({ email: "", role: "EMPLOYEE" });

  const handleInviteUser = () => {
    if (!formData.email) {
      toast.error("Email is required.");
      return;
    }

    dispatch(
      inviteStoreUserThunk({
        storeId: storeId,
        userData: formData,
      }),
    )
      .unwrap()
      .then(() => {
        toast.success("User invitation send successfully.");
        onClose();
      });
  };

  const isSubmitting = accessorAddStatus === "loading";
  return (
    <Modal
      openState={isOpen}
      onClose={onClose}
      className="space-y-4 p-4 w-[90vw] sm:w-lg"
      header={<ModalHeader title="Invite New User" />}
    >
      <div className="space-y-2">
        <Label htmlFor="email" required>
          User Email
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="user@example.com"
          value={formData.email}
          onValueChange={(e) => setFormData({ ...formData, email: e })}
        />
        <p className="text-xs text-muted-foreground italic">
          User must be already registered with EaseInv.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="role" required>
          Assign Role
        </Label>
        <Select
          id="role"
          options={ROLES}
          value={formData.role}
          onChange={(val) => setFormData({ ...formData, role: val })}
        />
      </div>
      <div className="flex justify-end gap-3 mt-6">
        <Button variant="none" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="dark"
          loading={isSubmitting}
          disabled={isSubmitting || !formData.email}
          onClick={handleInviteUser}
        >
          Send invitation
        </Button>
      </div>
    </Modal>
  );
};

const UserRoleEditModal = ({
  openState,
  userData,
  onClose,
}: {
  openState: boolean;
  userData: StoreAccessorDto;
  onClose: () => void;
}) => {
  const dispatch = useDispatch();
  const { accessorUpdateStatus } = useSelector(selectCurrentStoreState);
  const [formData, setFormData] = useState({ role: userData.role });

  const handleUpdateRole = () => {
    if (formData.role === userData.role) {
      toast.info("No changes made to the role.");
      onClose();
      return;
    }
    dispatch(
      updateStoreAccessorRoleThunk({
        storeId: userData.storeId,
        userId: userData.userId,
        newRole: formData.role,
      }),
    )
      .unwrap()
      .then(() => {
        toast.success("User role updated successfully.");
        onClose();
      });
  };

  const isSubmitting = accessorUpdateStatus === "loading";
  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="space-y-4 p-4 w-[90vw] sm:w-lg"
    >
      <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
        <UserAvatar userName={userData.userName} className="w-10 h-10" />
        <div>
          <p className="font-medium">{userData.userName}</p>
          <p className="text-sm text-muted-foreground">{userData.email}</p>
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="edit-role" required>
          Role
        </Label>
        <Select
          id="edit-role"
          options={ROLES}
          value={formData.role}
          onChange={(val) => setFormData({ ...formData, role: val })}
        />
      </div>
      <div className="flex justify-end gap-3 mt-6">
        <Button variant="none" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="dark"
          loading={isSubmitting}
          disabled={isSubmitting || formData.role === userData.role}
          onClick={handleUpdateRole}
        >
          Update Role
        </Button>
      </div>
    </Modal>
  );
};

const UserDeleteModal = ({
  openState,
  userData,
  onClose,
}: {
  openState: boolean;
  userData: StoreAccessorDto;
  onClose: () => void;
}) => {
  const dispatch = useDispatch();
  const { accessorDeleteStatus } = useSelector(selectCurrentStoreState);

  const handleDeleteUser = () => {
    dispatch(
      removeStoreAccessorThunk({
        storeId: userData.storeId,
        userId: userData.userId,
      }),
    )
      .unwrap()
      .then(() => {
        toast.success("User access removed successfully.");
        onClose();
      });
  };

  const isSubmitting = accessorDeleteStatus === "loading";
  return (
    <Modal
      openState={openState}
      onClose={onClose}
      className="space-y-6 p-4 w-[90vw] sm:w-lg"
      header={<ModalHeader title="Remove User Access" />}
    >
      <p className="text-muted-foreground">
        Are you sure you want to remove <strong>{userData.userName}</strong>&apos;s
        access to this store? They will no longer be able to view or manage any
        data in this store.
      </p>
      <div className="flex justify-end gap-3 mt-6">
        <Button variant="none" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="danger"
          // className="text-destructive"
          loading={isSubmitting}
          disabled={isSubmitting}
          onClick={handleDeleteUser}
        >
          Remove Access
        </Button>
      </div>
    </Modal>
  );
};
