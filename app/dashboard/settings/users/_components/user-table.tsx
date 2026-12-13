"use client";

import { SystemUser } from "@/lib/api";
import { BentoTile, StatusText, Tag } from "@/components/ui/hrd";

type UserTableProps = {
  users: SystemUser[];
  loading: boolean;
  onEdit: (user: SystemUser) => void;
  onDeactivate: (id: string) => void;
};

export function UserTable({ users, loading, onEdit, onDeactivate }: UserTableProps) {
  return (
    <BentoTile title="Daftar User">
      {loading ? (
        <p className="text-[14px] text-[var(--ink2)]">Memuat data user...</p>
      ) : (
        <div className="hrd-tbl">
          <table>
            <thead>
              <tr>
                <th>Username</th>
                <th>Nama</th>
                <th>Email</th>
                <th>Role</th>
                <th>Lokasi</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id}>
                  <td className="font-medium text-[var(--ink)]">
                    {user.username}
                  </td>
                  <td>{user.namaLengkap}</td>
                  <td className="text-[var(--ink2)]">{user.email || "-"}</td>
                  <td>
                    <Tag>{user.role}</Tag>
                  </td>
                  <td>{user.lokasi || "-"}</td>
                  <td>
                    <StatusText tone={user.isActive ? "ok" : "plain"}>
                      {user.isActive ? "Aktif" : "Nonaktif"}
                    </StatusText>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        className="hrd-btn sm"
                        onClick={() => onEdit(user)}
                      >
                        Edit
                      </button>
                      {user.isActive && (
                        <button
                          type="button"
                          className="hrd-btn sm danger"
                          onClick={() => onDeactivate(user.id)}
                        >
                          Nonaktifkan
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </BentoTile>
  );
}
