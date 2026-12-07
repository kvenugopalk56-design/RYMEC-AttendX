import React, { useCallback, useEffect, useState } from 'react';
import { MapPin, ScanBarcode, Plus, Trash2, CheckCircle2, Search, Save } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { ClassroomItem } from '../../types';
import { StatusChip } from '../ui/StatusChip';

interface BarcodeStudentRow {
  studentId: string;
  usn: string;
  fullName: string;
  email: string;
  isActive: boolean;
  departmentCode: string;
  sectionName: string;
  barcodeToken: string | null;
  registered: boolean;
}

export function GpsAndBarcodeAdminPanel({
  isSuperAdmin,
  onChanged,
}: {
  isSuperAdmin: boolean;
  onChanged?: () => void;
}) {
  const { pushToast } = useAuth();
  const [classrooms, setClassrooms] = useState<ClassroomItem[]>([]);
  const [barcodes, setBarcodes] = useState<BarcodeStudentRow[]>([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingToken, setEditingToken] = useState('');
  const [savingBarcode, setSavingBarcode] = useState(false);

  const [roomForm, setRoomForm] = useState({
    name: '',
    building: 'Academic Block',
    latitude: '15.1394',
    longitude: '76.9214',
    radiusMeters: '30',
  });
  const [savingRoom, setSavingRoom] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [rooms, bc] = await Promise.all([
        apiRequest<ClassroomItem[]>('/api/admin/classrooms'),
        apiRequest<BarcodeStudentRow[]>('/api/admin/barcodes'),
      ]);
      setClassrooms(rooms);
      setBarcodes(bc);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRoom(true);
    try {
      await apiRequest('/api/admin/classrooms', {
        method: 'POST',
        body: JSON.stringify({
          name: roomForm.name.trim(),
          building: roomForm.building.trim(),
          latitude: Number(roomForm.latitude),
          longitude: Number(roomForm.longitude),
          radiusMeters: Number(roomForm.radiusMeters) || 30,
          isActive: true,
        }),
      });
      setRoomForm({
        name: '',
        building: 'Academic Block',
        latitude: '15.1394',
        longitude: '76.9214',
        radiusMeters: '30',
      });
      await loadData();
      onChanged?.();
      pushToast({
        title: 'Classroom Geofence Added',
        message: 'GPS coordinates saved for classroom.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Failed to Add Classroom',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    } finally {
      setSavingRoom(false);
    }
  };

  const handleToggleClassroom = async (room: ClassroomItem) => {
    try {
      await apiRequest(`/api/admin/classrooms/${room.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !room.isActive }),
      });
      await loadData();
      onChanged?.();
    } catch (err) {
      pushToast({
        title: 'Update Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleDeleteClassroom = async (room: ClassroomItem) => {
    try {
      await apiRequest(`/api/admin/classrooms/${room.id}`, { method: 'DELETE' });
      await loadData();
      onChanged?.();
      pushToast({ title: 'Classroom Removed', message: `${room.name} deleted.`, variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Delete Failed',
        message: err instanceof ApiError ? err.message : 'Error',
        variant: 'error',
      });
    }
  };

  const handleSaveBarcode = async (studentId: string) => {
    setSavingBarcode(true);
    try {
      await apiRequest(`/api/admin/students/${studentId}/barcode`, {
        method: 'PATCH',
        body: JSON.stringify({ barcodeToken: editingToken.trim() || null }),
      });
      setEditingId(null);
      setEditingToken('');
      await loadData();
      onChanged?.();
      pushToast({
        title: 'Barcode Updated',
        message: 'Student College ID barcode mapping saved.',
        variant: 'success',
      });
    } catch (err) {
      pushToast({
        title: 'Barcode Assignment Failed',
        message: err instanceof ApiError ? err.message : 'Duplicate or invalid barcode',
        variant: 'error',
      });
    } finally {
      setSavingBarcode(false);
    }
  };

  const filteredBarcodes = barcodes.filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b.usn.toLowerCase().includes(q) ||
      b.fullName.toLowerCase().includes(q) ||
      (b.barcodeToken ?? '').toLowerCase().includes(q)
    );
  });

  const registeredCount = barcodes.filter((b) => b.registered).length;

  return (
    <div className="space-y-5">
      {/* Classroom GPS Geofence Configuration */}
      <div className="liquid-glass rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-500" />
              Classroom GPS Geofence Configuration
            </h3>
            <p className="text-xs text-slate-500">
              Register classroom coordinates and geofence radius (default 30m) for automatic GPS attendance.
            </p>
          </div>
          <StatusChip status={`${classrooms.filter((c) => c.isActive).length}_ACTIVE`} />
        </div>

        {isSuperAdmin && (
          <form onSubmit={handleCreateClassroom} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <input
              type="text"
              required
              placeholder="Room (e.g. AB-307)"
              value={roomForm.name}
              onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })}
              className="neu-input text-xs font-mono"
            />
            <input
              type="text"
              required
              placeholder="Building"
              value={roomForm.building}
              onChange={(e) => setRoomForm({ ...roomForm, building: e.target.value })}
              className="neu-input text-xs"
            />
            <input
              type="number"
              step="any"
              required
              placeholder="Latitude"
              value={roomForm.latitude}
              onChange={(e) => setRoomForm({ ...roomForm, latitude: e.target.value })}
              className="neu-input text-xs font-mono"
            />
            <input
              type="number"
              step="any"
              required
              placeholder="Longitude"
              value={roomForm.longitude}
              onChange={(e) => setRoomForm({ ...roomForm, longitude: e.target.value })}
              className="neu-input text-xs font-mono"
            />
            <input
              type="number"
              min={10}
              max={500}
              required
              placeholder="Radius (m)"
              value={roomForm.radiusMeters}
              onChange={(e) => setRoomForm({ ...roomForm, radiusMeters: e.target.value })}
              className="neu-input text-xs font-mono"
            />
            <button
              type="submit"
              disabled={savingRoom}
              className="neu-btn py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs flex items-center justify-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Add Room
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 uppercase text-[10px]">
                <th className="py-2 pr-3">Classroom</th>
                <th className="py-2 px-3">Building</th>
                <th className="py-2 px-3">Latitude</th>
                <th className="py-2 px-3">Longitude</th>
                <th className="py-2 px-3">Radius</th>
                <th className="py-2 px-3">Status</th>
                {isSuperAdmin && <th className="py-2 pl-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {classrooms.map((c) => (
                <tr key={c.id}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-blue-500">{c.name}</td>
                  <td className="py-2.5 px-3">{c.building}</td>
                  <td className="py-2.5 px-3 font-mono">{c.latitude}</td>
                  <td className="py-2.5 px-3 font-mono">{c.longitude}</td>
                  <td className="py-2.5 px-3 font-mono">{c.radiusMeters}m</td>
                  <td className="py-2.5 px-3">
                    <StatusChip status={c.isActive ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  {isSuperAdmin && (
                    <td className="py-2.5 pl-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleToggleClassroom(c)}
                        className="text-xs text-blue-500 hover:underline"
                      >
                        {c.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteClassroom(c)}
                        className="text-xs text-rose-500 hover:underline inline-flex items-center gap-0.5"
                      >
                        <Trash2 className="h-3 w-3" /> Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* College ID Barcode Registration & Management */}
      <div className="liquid-glass rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <ScanBarcode className="h-4 w-4 text-violet-500" />
              College ID Barcode Management
            </h3>
            <p className="text-xs text-slate-500">
              Assign and verify unique physical ID card barcodes ({registeredCount}/{barcodes.length} registered).
            </p>
          </div>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search USN, name, or barcode..."
              className="neu-input pl-8 py-1.5 text-xs w-64"
            />
          </div>
        </div>

        <div className="overflow-x-auto max-h-[380px]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-slate-500 uppercase text-[10px]">
                <th className="py-2 pr-3">USN</th>
                <th className="py-2 px-3">Student</th>
                <th className="py-2 px-3">Section</th>
                <th className="py-2 px-3">Barcode Token</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/50 dark:divide-white/5">
              {filteredBarcodes.map((b) => (
                <tr key={b.studentId}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-blue-500">{b.usn}</td>
                  <td className="py-2.5 px-3 font-semibold">{b.fullName}</td>
                  <td className="py-2.5 px-3 font-mono">{b.sectionName}</td>
                  <td className="py-2.5 px-3 font-mono">
                    {editingId === b.studentId ? (
                      <input
                        type="text"
                        value={editingToken}
                        onChange={(e) => setEditingToken(e.target.value)}
                        placeholder="Enter barcode value..."
                        className="neu-input py-1 px-2 text-xs font-mono w-48"
                      />
                    ) : (
                      b.barcodeToken || <span className="text-slate-400 italic">Not assigned</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusChip status={b.registered ? 'REGISTERED' : 'UNREGISTERED'} />
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    {editingId === b.studentId ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={savingBarcode}
                          onClick={() => handleSaveBarcode(b.studentId)}
                          className="neu-btn px-2.5 py-1 bg-emerald-600 text-white text-[11px] inline-flex items-center gap-1"
                        >
                          <Save className="h-3 w-3" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="text-[11px] text-slate-500 hover:underline"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(b.studentId);
                          setEditingToken(b.barcodeToken ?? `RYMEC-ID-${b.usn}`);
                        }}
                        className="text-xs text-blue-500 hover:underline inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {b.registered ? 'Edit' : 'Assign'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
