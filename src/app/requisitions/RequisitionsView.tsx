'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import {
  HospitalMaterialRequisition,
  RequisitionMaterialItem,
  UserRole,
} from '@/types';
import {
  PackagePlus,
  Search,
  Filter,
  FileText,
  Printer,
  PackageCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Building2,
  Plus,
  Sparkles,
  Download,
  Trash2,
  Edit,
  ExternalLink,
  ShieldCheck,
  Copy,
  Receipt,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MaterialRequisitionModal } from '@/components/requisition/MaterialRequisitionModal';
import { OfficialRequisitionDocumentModal } from '@/components/requisition/OfficialRequisitionDocumentModal';
import { ReceiveMaterialModal } from '@/components/requisition/ReceiveMaterialModal';
import {
  deleteMaterialRequisition,
  getMaterialRequisitions,
  RequisitionDashboardStats,
} from '@/app/actions/requisition-actions';
import { useRouter } from 'next/navigation';

interface RequisitionsViewProps {
  initialRequisitions: HospitalMaterialRequisition[];
  initialStats: RequisitionDashboardStats;
  clinicSettings: any;
  userRole: UserRole;
  currentUserName?: string;
}

export function RequisitionsView({
  initialRequisitions,
  initialStats,
  clinicSettings,
  userRole,
  currentUserName,
}: RequisitionsViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [requisitions, setRequisitions] = useState<HospitalMaterialRequisition[]>(initialRequisitions);
  const [stats, setStats] = useState<RequisitionDashboardStats>(initialStats);

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedPriority, setSelectedPriority] = useState('ALL');

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingRequisition, setEditingRequisition] = useState<HospitalMaterialRequisition | null>(null);

  const [isDocModalOpen, setIsDocModalOpen] = useState(false);
  const [viewingRequisition, setViewingRequisition] = useState<HospitalMaterialRequisition | null>(null);

  const [isReceiveModalOpen, setIsReceiveModalOpen] = useState(false);
  const [receivingRequisition, setReceivingRequisition] = useState<HospitalMaterialRequisition | null>(null);

  // Refresh data from server
  const refreshData = async () => {
    startTransition(async () => {
      const res = await getMaterialRequisitions({
        search,
        status: selectedStatus,
        category: selectedCategory,
        priority: selectedPriority,
      });
      setRequisitions(res.requisitions);
      setStats(res.stats);
      router.refresh();
    });
  };

  const handleSearchChange = (val: string) => {
    setSearch(val);
  };

  const filteredRequisitions = requisitions.filter((r) => {
    const matchesSearch =
      search === '' ||
      r.indentNo.toLowerCase().includes(search.toLowerCase()) ||
      r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.recipientName.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = selectedStatus === 'ALL' || r.status === selectedStatus;
    const matchesCategory = selectedCategory === 'ALL' || r.category === selectedCategory || r.category === 'MIXED';
    const matchesPriority = selectedPriority === 'ALL' || r.priority === selectedPriority;

    return matchesSearch && matchesStatus && matchesCategory && matchesPriority;
  });

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this requisition?')) return;
    const res = await deleteMaterialRequisition(id);
    if (res.success) {
      refreshData();
    } else {
      alert(res.error || 'Failed to delete requisition.');
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'DRAFT':
        return 'bg-slate-100 text-slate-700 border-slate-300';
      case 'PENDING_APPROVAL':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'APPROVED':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'ISSUED':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'SENT_TO_SELLER':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'PARTIALLY_RECEIVED':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      case 'FULFILLED':
        return 'bg-teal-100 text-teal-800 border-teal-300 font-semibold';
      case 'CANCELLED':
        return 'bg-rose-100 text-rose-800 border-rose-300';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const getPriorityBadgeClass = (priority: string) => {
    switch (priority) {
      case 'CRITICAL_EMERGENCY':
        return 'bg-red-100 text-red-800 border-red-300 font-bold';
      case 'URGENT':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'ROUTINE':
      default:
        return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-blue-100 text-blue-800 uppercase tracking-wider">
              Procurement & Indents
            </span>
            <span className="text-xs text-slate-400">•</span>
            <span className="text-xs text-slate-500 font-medium">Hospital Material Requirements</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Official Requirement Indents (Drugs, IV Fluids & Surgical)
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Issue official purchase requisitions to bulk sellers, pharmacy agencies, and hospital central stores with HMAC-SHA256 digital seals.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            onClick={() => {
              setEditingRequisition(null);
              setIsCreateModalOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 text-xs font-semibold h-9 shadow-xs"
          >
            <Plus className="w-4 h-4" />
            New Requirement Indent
          </Button>
        </div>
      </div>

      {/* KPI Stats Cards (Interactive Shortcuts) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <Card
          onClick={() => setSelectedStatus('ALL')}
          className={`border-slate-200 shadow-2xs cursor-pointer hover:shadow-md transition-all ${
            selectedStatus === 'ALL' ? 'ring-2 ring-blue-600 bg-blue-50/20' : 'hover:bg-slate-50/50'
          }`}
        >
          <CardHeader className="p-3.5 pb-1">
            <CardTitle className="text-xs font-medium text-slate-500 flex items-center justify-between">
              Total Requisitions
              {selectedStatus === 'ALL' && <span className="w-2 h-2 rounded-full bg-blue-600" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            <div className="text-xl font-bold text-slate-900 font-mono">{stats.totalRequisitions}</div>
            <p className="text-[10px] text-slate-400 mt-0.5">All created indents</p>
          </CardContent>
        </Card>

        <Card
          onClick={() => setSelectedStatus(selectedStatus === 'DRAFT' ? 'ALL' : 'DRAFT')}
          className={`border-amber-200 bg-amber-50/30 shadow-2xs cursor-pointer hover:shadow-md transition-all ${
            selectedStatus === 'DRAFT' ? 'ring-2 ring-amber-500 bg-amber-100/40' : 'hover:bg-amber-50/60'
          }`}
        >
          <CardHeader className="p-3.5 pb-1">
            <CardTitle className="text-xs font-medium text-amber-700 flex items-center justify-between">
              Draft / Pending
              {selectedStatus === 'DRAFT' && <span className="w-2 h-2 rounded-full bg-amber-500" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            <div className="text-xl font-bold text-amber-900 font-mono">{stats.pendingApproval}</div>
            <p className="text-[10px] text-amber-600 mt-0.5">Awaiting issue/sign-off</p>
          </CardContent>
        </Card>

        <Card
          onClick={() => setSelectedStatus(selectedStatus === 'ISSUED' ? 'ALL' : 'ISSUED')}
          className={`border-emerald-200 bg-emerald-50/30 shadow-2xs cursor-pointer hover:shadow-md transition-all ${
            selectedStatus === 'ISSUED' ? 'ring-2 ring-emerald-500 bg-emerald-100/40' : 'hover:bg-emerald-50/60'
          }`}
        >
          <CardHeader className="p-3.5 pb-1">
            <CardTitle className="text-xs font-medium text-emerald-700 flex items-center justify-between">
              Issued to Sellers
              {selectedStatus === 'ISSUED' && <span className="w-2 h-2 rounded-full bg-emerald-500" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            <div className="text-xl font-bold text-emerald-900 font-mono">{stats.issuedCount}</div>
            <p className="text-[10px] text-emerald-600 mt-0.5">Active with suppliers</p>
          </CardContent>
        </Card>

        <Card
          onClick={() => setSelectedStatus(selectedStatus === 'FULFILLED' ? 'ALL' : 'FULFILLED')}
          className={`border-teal-200 bg-teal-50/30 shadow-2xs cursor-pointer hover:shadow-md transition-all ${
            selectedStatus === 'FULFILLED' ? 'ring-2 ring-teal-500 bg-teal-100/40' : 'hover:bg-teal-50/60'
          }`}
        >
          <CardHeader className="p-3.5 pb-1">
            <CardTitle className="text-xs font-medium text-teal-700 flex items-center justify-between">
              Fulfilled & Inwarded
              {selectedStatus === 'FULFILLED' && <span className="w-2 h-2 rounded-full bg-teal-500" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            <div className="text-xl font-bold text-teal-900 font-mono">{stats.fulfilledCount}</div>
            <p className="text-[10px] text-teal-600 mt-0.5">Stock received in pharmacy</p>
          </CardContent>
        </Card>

        <Card className="border-blue-200 bg-blue-50/30 shadow-2xs col-span-2 sm:col-span-1">
          <CardHeader className="p-3.5 pb-1">
            <CardTitle className="text-xs font-medium text-blue-700">Est. Total Valuation</CardTitle>
          </CardHeader>
          <CardContent className="p-3.5 pt-0">
            <div className="text-xl font-bold text-blue-900 font-mono">
              ₹{Number(stats.totalEstimatedValuation).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </div>
            <p className="text-[10px] text-blue-600 mt-0.5">Total procurement budget</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 flex-1 min-w-[260px]">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <Input
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by indent no, subject, agency or supplier name..."
              className="pl-8 pr-8 text-xs h-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="APPROVED">Approved</option>
            <option value="ISSUED">Issued to Supplier</option>
            <option value="SENT_TO_SELLER">Sent to Seller</option>
            <option value="PARTIALLY_RECEIVED">Partially Received</option>
            <option value="FULFILLED">Fulfilled / Received</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium"
          >
            <option value="ALL">All Categories</option>
            <option value="DRUGS">Drugs & Medicines</option>
            <option value="IV_FLUIDS">IV Fluids & Infusions</option>
            <option value="SURGICAL_MATERIALS">Surgical Consumables</option>
            <option value="MIXED">Mixed Indent</option>
          </select>

          {/* Priority Filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium"
          >
            <option value="ALL">All Priorities</option>
            <option value="ROUTINE">Routine</option>
            <option value="URGENT">Urgent</option>
            <option value="CRITICAL_EMERGENCY">Critical Emergency</option>
          </select>

          {(search || selectedStatus !== 'ALL' || selectedCategory !== 'ALL' || selectedPriority !== 'ALL') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setSelectedStatus('ALL');
                setSelectedCategory('ALL');
                setSelectedPriority('ALL');
              }}
              className="h-9 text-xs text-slate-500 hover:text-slate-800"
            >
              Reset Filters
            </Button>
          )}
        </div>
      </div>

      {/* Main Requisitions Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xs overflow-hidden">
        {filteredRequisitions.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-3">
            <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-700">
              {search || selectedStatus !== 'ALL' || selectedCategory !== 'ALL' || selectedPriority !== 'ALL'
                ? 'No indents match your search or filter criteria'
                : 'No requirement indents found'}
            </h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              {search || selectedStatus !== 'ALL' || selectedCategory !== 'ALL' || selectedPriority !== 'ALL'
                ? 'Try adjusting your search terms or clearing status and category filters.'
                : 'Create your first official requirement request to bulk sellers, pharmacy agencies, or partner hospitals.'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {(search || selectedStatus !== 'ALL' || selectedCategory !== 'ALL' || selectedPriority !== 'ALL') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearch('');
                    setSelectedStatus('ALL');
                    setSelectedCategory('ALL');
                    setSelectedPriority('ALL');
                  }}
                  className="text-xs h-8"
                >
                  Clear Filters
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => {
                  setEditingRequisition(null);
                  setIsCreateModalOpen(true);
                }}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5 h-8"
              >
                <Plus className="w-4 h-4" />
                Create Requirement Indent
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Indent No. & Date</th>
                  <th className="py-3 px-4">Requisition Subject</th>
                  <th className="py-3 px-4">Target Supplier / Agency</th>
                  <th className="py-3 px-4">Category & Dept</th>
                  <th className="py-3 px-4 text-center">Items</th>
                  <th className="py-3 px-4 text-right">Est. Valuation</th>
                  <th className="py-3 px-4 text-center">Priority</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequisitions.map((req) => {
                  let itemCount = 0;
                  try {
                    const parsed = req.items || JSON.parse(req.itemsJson || '[]');
                    itemCount = parsed.length;
                  } catch {
                    itemCount = 0;
                  }

                  return (
                    <tr key={req.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Indent No & Date */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-slate-900 font-mono text-[11px] text-blue-700">
                            {req.indentNo}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(req.indentNo);
                            }}
                            title="Copy Indent No"
                            className="text-slate-400 hover:text-blue-600 p-0.5 rounded transition-colors"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {req.createdAt
                            ? new Date(req.createdAt).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '—'}
                        </div>
                      </td>

                      {/* Subject */}
                      <td className="py-3 px-4 max-w-xs">
                        <div className="font-semibold text-slate-900 line-clamp-1">{req.title}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Req by: <span className="font-medium text-slate-700">{req.requestedByName}</span>
                        </div>
                      </td>

                      {/* Target Supplier / Agency */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800">{req.recipientName}</div>
                        <div className="text-[10px] text-slate-400 capitalize">
                          {req.recipientType.replace('_', ' ').toLowerCase()}
                        </div>
                      </td>

                      {/* Category & Dept */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-700">{req.category.replace('_', ' ')}</div>
                        <div className="text-[10px] text-slate-400">
                          Dept: {req.department.replace('_', ' ')}
                        </div>
                      </td>

                      {/* Items Count */}
                      <td className="py-3 px-4 text-center font-mono font-medium text-slate-700">
                        {itemCount}
                      </td>

                      {/* Valuation */}
                      <td className="py-3 px-4 text-right font-bold text-slate-900 font-mono whitespace-nowrap">
                        ₹{Number(req.totalEstimatedAmount).toLocaleString('en-IN')}
                      </td>

                      {/* Priority */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] border ${getPriorityBadgeClass(req.priority)}`}>
                          {req.priority.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <span className={`px-2 py-0.5 rounded text-[10px] border ${getStatusBadgeClass(req.status)}`}>
                          {req.status.replace('_', ' ')}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Dedicated Open Page */}
                          <Link href={`/requisitions/${req.indentNo}`}>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-[11px] gap-1 border-slate-300 text-slate-700 hover:bg-slate-100"
                              title="Open Full Indent Document"
                            >
                              <ExternalLink className="w-3 h-3" />
                              Open
                            </Button>
                          </Link>

                          {/* Instant Print Button */}
                          <Link
                            href={`/print?type=indent&id=${req.indentNo}&autoprint=1`}
                            target="_blank"
                            title="Direct Print Official Indent A4"
                          >
                            <Button
                              size="sm"
                              className="h-7 px-2.5 text-[11px] gap-1 bg-blue-600 hover:bg-blue-700 text-white font-medium shadow-2xs"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              Print
                            </Button>
                          </Link>

                          {/* Official Document Modal Preview */}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 text-[11px] gap-1 font-medium"
                            onClick={() => {
                              setViewingRequisition(req);
                              setIsDocModalOpen(true);
                            }}
                            title="Quick View Official Document"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Sheet
                          </Button>

                          {/* Receive Delivery (if Issued or Approved) */}
                          {(req.status === 'ISSUED' || req.status === 'APPROVED' || req.status === 'SENT_TO_SELLER' || req.status === 'PARTIALLY_RECEIVED') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 text-[11px] gap-1 font-medium"
                              onClick={() => {
                                setReceivingRequisition(req);
                                setIsReceiveModalOpen(true);
                              }}
                              title="Receive Consignment & Inward to Pharmacy Stock"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              Receive
                            </Button>
                          )}

                          {/* Edit (if Draft or Pending) */}
                          {(req.status === 'DRAFT' || req.status === 'PENDING_APPROVAL') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-slate-500 hover:text-slate-800 hover:bg-slate-100"
                              onClick={() => {
                                setEditingRequisition(req);
                                setIsCreateModalOpen(true);
                              }}
                              title="Edit Indent"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                          )}

                          {/* Delete (if Draft or Cancelled) */}
                          {(req.status === 'DRAFT' || req.status === 'CANCELLED') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-slate-400 hover:text-red-600 hover:bg-red-50"
                              onClick={() => handleDelete(req.id)}
                              title="Delete Draft Indent"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modals */}
      <MaterialRequisitionModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingRequisition(null);
        }}
        editingRequisition={editingRequisition}
        onSuccess={() => {
          refreshData();
        }}
      />

      <OfficialRequisitionDocumentModal
        isOpen={isDocModalOpen}
        onClose={() => {
          setIsDocModalOpen(false);
          setViewingRequisition(null);
        }}
        requisition={viewingRequisition}
        clinicSettings={clinicSettings}
        onStatusUpdated={() => {
          refreshData();
        }}
        onOpenReceiveModal={(req) => {
          setReceivingRequisition(req);
          setIsReceiveModalOpen(true);
        }}
      />

      <ReceiveMaterialModal
        isOpen={isReceiveModalOpen}
        onClose={() => {
          setIsReceiveModalOpen(false);
          setReceivingRequisition(null);
        }}
        requisition={receivingRequisition}
        onSuccess={() => {
          refreshData();
        }}
      />
    </div>
  );
}
