'use client';

import React, { useState, useTransition } from 'react';
import {
  DailyOperationsAuditResult,
  getDailyOperationsReport,
  deleteHospitalExpense,
} from '@/app/actions/daybook-actions';
import { UserRole, HospitalCashExpense, MaterialFlowItem, MoneyTransactionItem } from '@/types';
import {
  Calendar,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Layers,
  Receipt,
  Plus,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Printer,
  RefreshCw,
  FileSpreadsheet,
  Package,
  ArrowUpRight,
  ArrowDownRight,
  Search,
  Filter,
  Lock,
  Unlock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RecordExpenseModal } from '@/components/daybook/RecordExpenseModal';
import { DaybookClosureModal } from '@/components/daybook/DaybookClosureModal';
import { OfficialDaybookPrintModal } from '@/components/daybook/OfficialDaybookPrintModal';
import { useRouter } from 'next/navigation';

interface DaybookViewProps {
  initialReport: DailyOperationsAuditResult;
  userRole: UserRole;
  currentUserName?: string;
}

export function DaybookView({
  initialReport,
  userRole,
  currentUserName,
}: DaybookViewProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [report, setReport] = useState<DailyOperationsAuditResult>(initialReport);
  const [selectedDate, setSelectedDate] = useState<string>(initialReport.date);
  const [activeTab, setActiveTab] = useState<'flow' | 'gainloss' | 'money'>('flow');

  // Filters for Flow Tab
  const [flowSearch, setFlowSearch] = useState('');
  const [flowFilter, setFlowFilter] = useState<'ALL' | 'INWARD' | 'DISPATCHED' | 'CONSUMED' | 'WASTED'>('ALL');

  // Filters for Money Tab
  const [moneySearch, setMoneySearch] = useState('');
  const [moneyTypeFilter, setMoneyTypeFilter] = useState<'ALL' | 'INFLOW' | 'OUTFLOW'>('ALL');
  const [moneyMethodFilter, setMoneyMethodFilter] = useState<'ALL' | 'Cash' | 'UPI' | 'Card'>('ALL');

  // Modals
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isClosureModalOpen, setIsClosureModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState<number | null>(null);

  const reloadReport = (targetDate = selectedDate) => {
    startTransition(async () => {
      try {
        const fresh = await getDailyOperationsReport(targetDate);
        setReport(fresh);
      } catch (err) {
        console.error('Failed to load daybook report:', err);
      }
    });
  };

  const handleDateChange = (newDate: string) => {
    setSelectedDate(newDate);
    reloadReport(newDate);
  };

  const getLocalDateString = (d: Date = new Date()): string => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const handleSetQuickDate = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() - offsetDays);
    const dateStr = getLocalDateString(d);
    handleDateChange(dateStr);
  };

  const handleDeleteExpense = async (id: number) => {
    if (!confirm('Are you sure you want to delete this expense voucher? This will update the daily cashbook.')) {
      return;
    }
    setDeletingExpenseId(id);
    try {
      const res = await deleteHospitalExpense(id);
      if (res.success) {
        reloadReport();
      } else {
        alert(res.error || 'Failed to delete expense');
      }
    } catch (err: any) {
      alert(err.message || 'Error deleting expense');
    } finally {
      setDeletingExpenseId(null);
    }
  };

  const { flow, gainLoss, cashbook, closure, expenses, clinicSettings } = report;

  // Filtered Flow Items
  const allFlowItems: MaterialFlowItem[] = [
    ...flow.inwardItems,
    ...flow.dispatchedItems,
    ...flow.consumedItems,
    ...flow.wastedItems,
  ];

  const inwardValuation = flow.inwardItems.reduce((acc, item) => acc + (item.costValuation || 0), 0);
  const wastageLossTotal = gainLoss.expiredLoss + gainLoss.damagedLoss;

  const filteredFlowItems = allFlowItems.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(flowSearch.toLowerCase()) ||
      item.category.toLowerCase().includes(flowSearch.toLowerCase()) ||
      (item.detail && item.detail.toLowerCase().includes(flowSearch.toLowerCase()));
    const matchesType = flowFilter === 'ALL' || item.type === flowFilter;
    return matchesSearch && matchesType;
  });

  // Filtered Money Transactions
  const filteredMoneyItems = cashbook.transactions.filter((tx) => {
    const matchesSearch =
      tx.referenceNo.toLowerCase().includes(moneySearch.toLowerCase()) ||
      tx.entityName.toLowerCase().includes(moneySearch.toLowerCase()) ||
      tx.details.toLowerCase().includes(moneySearch.toLowerCase());
    const matchesType =
      moneyTypeFilter === 'ALL' ||
      (moneyTypeFilter === 'INFLOW' && (tx.type === 'INFLOW_INVOICE' || tx.type === 'INFLOW_DEPOSIT')) ||
      (moneyTypeFilter === 'OUTFLOW' && tx.type === 'OUTFLOW_EXPENSE');
    const matchesMethod =
      moneyMethodFilter === 'ALL' || tx.paymentMethod === moneyMethodFilter;
    return matchesSearch && matchesType && matchesMethod;
  });

  const isToday = selectedDate === getLocalDateString();
  const isClosed = !!closure;

  // Category expense grouping
  const expenseCategoryMap: Record<string, { count: number; amount: number }> = {};
  for (const exp of expenses) {
    if (!expenseCategoryMap[exp.category]) {
      expenseCategoryMap[exp.category] = { count: 0, amount: 0 };
    }
    expenseCategoryMap[exp.category].count += 1;
    expenseCategoryMap[exp.category].amount += exp.amount;
  }
  const expensesByCategory = Object.entries(expenseCategoryMap).map(([category, data]) => ({
    category,
    count: data.count,
    amount: data.amount,
  }));

  return (
    <div className="container mx-auto p-4 md:p-6 max-w-7xl space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-gradient-to-r from-emerald-900/90 via-teal-900/80 to-slate-900 p-6 rounded-2xl text-white shadow-xl border border-emerald-700/40">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-emerald-500/20 rounded-xl border border-emerald-400/30">
              <Layers className="w-7 h-7 text-emerald-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                  Daily Operations & Audit Daybook
                </h1>
                {isClosed ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/30 text-emerald-200 border border-emerald-400/50">
                    <Lock className="w-3.5 h-3.5" /> SEALED & CLOSED
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/30 text-amber-200 border border-amber-400/50">
                    <Unlock className="w-3.5 h-3.5" /> OPEN (LIVE)
                  </span>
                )}
              </div>
              <p className="text-emerald-100/80 text-sm mt-1">
                Material Flow Ledger • Cost & Gains Accounting • Money Account & Cash Drawer Audit
              </p>
            </div>
          </div>
        </div>

        {/* Date Selector & Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-1 bg-white/10 p-1.5 rounded-xl border border-white/20">
            <Calendar className="w-4 h-4 text-emerald-300 ml-2" />
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="bg-transparent border-0 text-white font-medium text-sm focus-visible:ring-0 w-36 h-8 [color-scheme:dark]"
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleSetQuickDate(0)}
              className={`h-7 px-2 text-xs rounded-lg ${
                isToday ? 'bg-emerald-500 text-white font-bold' : 'text-emerald-200 hover:bg-white/10'
              }`}
            >
              Today
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleSetQuickDate(1)}
              className="h-7 px-2 text-xs text-emerald-200 hover:bg-white/10 rounded-lg"
            >
              Yesterday
            </Button>
          </div>

          <Button
            size="sm"
            onClick={() => reloadReport()}
            disabled={isPending}
            variant="outline"
            className="bg-white/10 hover:bg-white/20 text-white border-white/20 h-9"
          >
            <RefreshCw className={`w-4 h-4 mr-1 ${isPending ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            size="sm"
            onClick={() => setIsExpenseModalOpen(true)}
            className="bg-amber-600 hover:bg-amber-500 text-white h-9 shadow-md"
          >
            <Plus className="w-4 h-4 mr-1" />
            Record Expense
          </Button>

          {!isClosed ? (
            <Button
              size="sm"
              onClick={() => setIsClosureModalOpen(true)}
              className="bg-emerald-600 hover:bg-emerald-500 text-white h-9 shadow-md"
            >
              <ShieldCheck className="w-4 h-4 mr-1" />
              Close & Seal Daybook
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => setIsClosureModalOpen(true)}
              variant="outline"
              className="bg-emerald-950/60 text-emerald-200 border-emerald-500/40 hover:bg-emerald-900/60 h-9"
            >
              <CheckCircle2 className="w-4 h-4 mr-1 text-emerald-400" />
              Re-Seal Drawer
            </Button>
          )}

          <Button
            size="sm"
            onClick={() => setIsPrintModalOpen(true)}
            variant="secondary"
            className="bg-white text-slate-900 hover:bg-slate-100 font-semibold h-9 shadow-md"
          >
            <Printer className="w-4 h-4 mr-1" />
            Official Report
          </Button>
        </div>
      </div>

      {/* Sealed Banner if closed */}
      {closure && (
        <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-4 rounded-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-3 text-sm">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-100 dark:bg-emerald-900/50 rounded-lg text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="font-bold text-emerald-900 dark:text-emerald-200">
                Daybook Sealed & Certified {closure.closedAt ? `on ${new Date(closure.closedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''} by {closure.auditedByName}
              </p>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-mono mt-0.5">
                Digital Seal: {closure.digitalSealHash ? closure.digitalSealHash.slice(0, 32) : ''}...
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold">
            <div className="bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
              Expected Drawer: <span className="font-mono text-slate-900 dark:text-white">₹{closure.expectedClosingCash.toFixed(2)}</span>
            </div>
            <div className="bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-800">
              Counted Cash: <span className="font-mono text-slate-900 dark:text-white">₹{closure.actualCashCounted.toFixed(2)}</span>
            </div>
            <div
              className={`px-3 py-1.5 rounded-lg font-bold ${
                closure.cashVariance === 0
                  ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                  : closure.cashVariance > 0
                  ? 'bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200'
                  : 'bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200'
              }`}
            >
              Variance: {closure.cashVariance >= 0 ? `+₹${closure.cashVariance.toFixed(2)}` : `-₹${Math.abs(closure.cashVariance).toFixed(2)}`}
            </div>
          </div>
        </div>
      )}

      {/* Top 6 KPI Metric Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Card 1: Revenue */}
        <Card className="border-l-4 border-l-emerald-500 shadow-sm">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Total Inflows
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">
              ₹{gainLoss.totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-muted-foreground mt-1 flex justify-between">
              <span>Cash: ₹{cashbook.cashInflow.toFixed(0)}</span>
              <span>UPI: ₹{cashbook.upiInflow.toFixed(0)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: COGS */}
        <Card className="border-l-4 border-l-blue-500 shadow-sm">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Cost of Stock Used
              <Layers className="w-3.5 h-3.5 text-blue-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-extrabold text-blue-700 dark:text-blue-400 font-mono">
              ₹{gainLoss.totalCogs.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1 truncate">
              {flow.totalConsumedCount} items dispensed to patients
            </p>
          </CardContent>
        </Card>

        {/* Card 3: Gross Trading Margin */}
        <Card className="border-l-4 border-l-teal-500 shadow-sm">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Gross Margin
              <TrendingUp className="w-3.5 h-3.5 text-teal-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-extrabold text-teal-700 dark:text-teal-400 font-mono">
              ₹{gainLoss.grossTradingGain.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Margin Rate: {gainLoss.profitMarginPercent}%
            </p>
          </CardContent>
        </Card>

        {/* Card 4: Wastage Losses */}
        <Card className="border-l-4 border-l-rose-500 shadow-sm">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Stock Wastage Loss
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-extrabold text-rose-700 dark:text-rose-400 font-mono">
              ₹{wastageLossTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              Expired & damaged write-offs
            </p>
          </CardContent>
        </Card>

        {/* Card 5: Daily Expenses */}
        <Card className="border-l-4 border-l-amber-500 shadow-sm">
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Day Operating Expenses
              <Receipt className="w-3.5 h-3.5 text-amber-500" />
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div className="text-xl font-extrabold text-amber-700 dark:text-amber-400 font-mono">
              ₹{gainLoss.totalOperatingExpenses.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">
              {expenses.length} vouchers recorded
            </p>
          </CardContent>
        </Card>

        {/* Card 6: Net Operating Gain / Loss */}
        <Card
          className={`border-l-4 shadow-sm ${
            gainLoss.netOperatingGain >= 0 ? 'border-l-emerald-600' : 'border-l-red-600'
          }`}
        >
          <CardHeader className="p-3 pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground flex items-center justify-between">
              Net Day Gain / Profit
              {gainLoss.netOperatingGain >= 0 ? (
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 text-red-600" />
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-3 pt-0">
            <div
              className={`text-xl font-black font-mono ${
                gainLoss.netOperatingGain >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              ₹{gainLoss.netOperatingGain.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1 font-medium">
              Drawer: ₹{cashbook.expectedClosingCash.toFixed(0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex border-b border-border bg-card rounded-xl p-1 gap-1">
        <button
          onClick={() => setActiveTab('flow')}
          className={`flex-1 py-3 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
            activeTab === 'flow'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>General Flow of Things</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-white/20">
            {allFlowItems.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('gainloss')}
          className={`flex-1 py-3 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
            activeTab === 'gainloss'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>Daily Gains & Losses</span>
          <span
            className={`ml-1 px-2 py-0.5 text-xs rounded-full font-mono ${
              gainLoss.netOperatingGain >= 0 ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200'
            }`}
          >
            ₹{gainLoss.netOperatingGain >= 0 ? `+${gainLoss.netOperatingGain.toFixed(0)}` : gainLoss.netOperatingGain.toFixed(0)}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('money')}
          className={`flex-1 py-3 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-all ${
            activeTab === 'money'
              ? 'bg-emerald-600 text-white shadow-md'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Money Accounts & Cash Drawer Audit</span>
          <span className="ml-1 px-2 py-0.5 text-xs rounded-full bg-white/20">
            {cashbook.transactions.length}
          </span>
        </button>
      </div>

      {/* ======================================================== */}
      {/* TAB 1: GENERAL FLOW OF THINGS */}
      {/* ======================================================== */}
      {activeTab === 'flow' && (
        <div className="space-y-4">
          {/* Quick Flow Category Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              onClick={() => setFlowFilter('INWARD')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                flowFilter === 'INWARD'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-400'
                  : 'bg-card hover:bg-muted/50 border-border'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <span>Inward Received</span>
                <ArrowDownRight className="w-4 h-4" />
              </div>
              <div className="text-xl font-bold mt-1 text-foreground">
                {flow.totalInwardCount} <span className="text-xs font-normal text-muted-foreground">units</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Valuation: ₹{inwardValuation.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div
              onClick={() => setFlowFilter('DISPATCHED')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                flowFilter === 'DISPATCHED'
                  ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-500 ring-2 ring-blue-400'
                  : 'bg-card hover:bg-muted/50 border-border'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-blue-700 dark:text-blue-400">
                <span>Dispatched to Depts</span>
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <div className="text-xl font-bold mt-1 text-foreground">
                {flow.totalDispatchedCount} <span className="text-xs font-normal text-muted-foreground">units</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                To OT, ICU, OPD, IPD wards
              </p>
            </div>

            <div
              onClick={() => setFlowFilter('CONSUMED')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                flowFilter === 'CONSUMED'
                  ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-500 ring-2 ring-purple-400'
                  : 'bg-card hover:bg-muted/50 border-border'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-purple-700 dark:text-purple-400">
                <span>Consumed by Patients</span>
                <Package className="w-4 h-4" />
              </div>
              <div className="text-xl font-bold mt-1 text-foreground">
                {flow.totalConsumedCount} <span className="text-xs font-normal text-muted-foreground">units</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                COGS: ₹{gainLoss.totalCogs.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>

            <div
              onClick={() => setFlowFilter('WASTED')}
              className={`p-3 rounded-xl border cursor-pointer transition-all ${
                flowFilter === 'WASTED'
                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 ring-2 ring-rose-400'
                  : 'bg-card hover:bg-muted/50 border-border'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-semibold text-rose-700 dark:text-rose-400">
                <span>Expired / Damaged</span>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="text-xl font-bold mt-1 text-foreground">
                {flow.totalWastedCount} <span className="text-xs font-normal text-muted-foreground">units</span>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                Loss: ₹{wastageLossTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
            </div>
          </div>

          {/* Search & Sub-Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-card p-3 rounded-xl border border-border">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Search items, categories..."
                value={flowSearch}
                onChange={(e) => setFlowSearch(e.target.value)}
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
              <span className="text-xs text-muted-foreground mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" /> Type:
              </span>
              {(['ALL', 'INWARD', 'DISPATCHED', 'CONSUMED', 'WASTED'] as const).map((t) => (
                <Button
                  key={t}
                  size="sm"
                  variant={flowFilter === t ? 'default' : 'outline'}
                  onClick={() => setFlowFilter(t)}
                  className={`h-8 text-xs ${
                    flowFilter === t ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : ''
                  }`}
                >
                  {t === 'ALL' ? 'All Activity' : t}
                </Button>
              ))}
            </div>
          </div>

          {/* Flow Items Table */}
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/70 text-muted-foreground text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Item & Specification</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Flow Event</th>
                    <th className="py-3 px-4 text-right">Quantity</th>
                    <th className="py-3 px-4 text-right">Valuation / Cost</th>
                    <th className="py-3 px-4">Destination / Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredFlowItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-muted-foreground">
                        <Package className="w-10 h-10 mx-auto mb-2 opacity-30" />
                        <p className="font-medium">No material flow movements recorded for {selectedDate}</p>
                        <p className="text-xs mt-1">Dispensed medicines, department dispatches, and inward deliveries appear here automatically.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredFlowItems.map((item, idx) => {
                      const badgeConfig = {
                        INWARD: { bg: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border-emerald-300', text: 'INWARD STOCK' },
                        DISPATCHED: { bg: 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 border-blue-300', text: 'DEPT DISPATCH' },
                        CONSUMED: { bg: 'bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 border-purple-300', text: 'CONSUMED' },
                        WASTED: { bg: 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 border-rose-300', text: 'WASTE / EXPIRED' },
                      }[item.type];

                      return (
                        <tr key={idx} className="hover:bg-muted/40 transition-colors">
                          <td className="py-3 px-4 font-semibold text-foreground">
                            {item.name}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {item.category}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeConfig.bg}`}>
                              {badgeConfig.text}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-foreground">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-muted-foreground">
                            {item.costValuation !== undefined ? `₹${item.costValuation.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-xs text-muted-foreground">
                            {item.detail || '—'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 2: DAILY GAINS & LOSSES */}
      {/* ======================================================== */}
      {activeTab === 'gainloss' && (
        <div className="space-y-6">
          {/* Detailed P&L Breakdown Card */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-card p-6 rounded-2xl border border-border shadow-sm space-y-6">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-lg font-bold">Operational Profit & Loss Statement</h3>
                </div>
                <span className="text-xs text-muted-foreground font-mono">Date: {selectedDate}</span>
              </div>

              {/* P&L Line Items */}
              <div className="space-y-3 text-sm">
                <div className="flex justify-between items-center py-2 px-3 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-lg">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                    A. Gross Operational Inflows / Revenue
                    <p className="text-xs text-muted-foreground font-normal">OPD consultations, pharmacy sales, IPD bed/advance deposits</p>
                  </div>
                  <div className="text-base font-bold font-mono text-emerald-700 dark:text-emerald-300">
                    + ₹{gainLoss.totalRevenue.toFixed(2)}
                  </div>
                </div>

                <div className="flex justify-between items-center py-2 px-3 bg-blue-50/50 dark:bg-blue-950/20 rounded-lg">
                  <div className="font-semibold text-blue-900 dark:text-blue-200">
                    B. Less: Cost of Goods Consumed (COGS)
                    <p className="text-xs text-muted-foreground font-normal">Direct purchase valuation of drugs, IVs, and surgical consumables used</p>
                  </div>
                  <div className="text-base font-bold font-mono text-blue-700 dark:text-blue-300">
                    - ₹{gainLoss.totalCogs.toFixed(2)}
                  </div>
                </div>

                <div className="flex justify-between items-center py-2 px-3 bg-teal-50 dark:bg-teal-950/30 rounded-lg font-bold border border-teal-200 dark:border-teal-800">
                  <div className="text-teal-900 dark:text-teal-200">
                    Gross Trading Margin (A - B)
                    <p className="text-xs text-muted-foreground font-normal">Margin rate: {gainLoss.profitMarginPercent}%</p>
                  </div>
                  <div className="text-lg font-black font-mono text-teal-800 dark:text-teal-200">
                    ₹{gainLoss.grossTradingGain.toFixed(2)}
                  </div>
                </div>

                <div className="flex justify-between items-center py-2 px-3 bg-rose-50/50 dark:bg-rose-950/20 rounded-lg">
                  <div className="font-semibold text-rose-900 dark:text-rose-200">
                    C. Less: Wastage Losses (Expired & Damaged Stock)
                    <p className="text-xs text-muted-foreground font-normal">Discarded or broken vials, outdated medications</p>
                  </div>
                  <div className="text-base font-bold font-mono text-rose-700 dark:text-rose-300">
                    - ₹{wastageLossTotal.toFixed(2)}
                  </div>
                </div>

                <div className="flex justify-between items-center py-2 px-3 bg-amber-50/50 dark:bg-amber-950/20 rounded-lg">
                  <div className="font-semibold text-amber-900 dark:text-amber-200">
                    D. Less: Hospital Daily Operating Expenses
                    <p className="text-xs text-muted-foreground font-normal">Petty cash, vendor invoices, biomedical waste, utilities, staff daily meals</p>
                  </div>
                  <div className="text-base font-bold font-mono text-amber-700 dark:text-amber-300">
                    - ₹{gainLoss.totalOperatingExpenses.toFixed(2)}
                  </div>
                </div>

                {/* Final Net Gain */}
                <div
                  className={`flex justify-between items-center p-4 rounded-xl border ${
                    gainLoss.netOperatingGain >= 0
                      ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
                      : 'bg-rose-600 text-white border-rose-500 shadow-md'
                  }`}
                >
                  <div>
                    <h4 className="text-base font-bold uppercase tracking-wider">
                      Net Day Operating {gainLoss.netOperatingGain >= 0 ? 'Gain (Surplus)' : 'Deficit (Loss)'}
                    </h4>
                    <p className="text-xs text-white/80">
                      Calculated after stock usage costs, discard loss, and day expense vouchers
                    </p>
                  </div>
                  <div className="text-2xl font-black font-mono">
                    ₹{gainLoss.netOperatingGain.toFixed(2)}
                  </div>
                </div>
              </div>
            </div>

            {/* Expenses by Category Breakdown */}
            <div className="bg-card p-6 rounded-2xl border border-border shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-amber-500" />
                  Expenses By Category
                </h3>
                <span className="text-xs text-muted-foreground">Total: ₹{gainLoss.totalOperatingExpenses.toFixed(2)}</span>
              </div>

              {expensesByCategory.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground text-xs">
                  No hospital expense vouchers recorded for today.
                </div>
              ) : (
                <div className="space-y-3">
                  {expensesByCategory.map((c, i) => (
                    <div key={i} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span>{c.category.replace(/_/g, ' ')}</span>
                        <span className="font-mono">₹{c.amount.toFixed(2)} ({c.count})</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-amber-500 h-2 rounded-full"
                          style={{
                            width: `${Math.min(100, Math.round((c.amount / (gainLoss.totalOperatingExpenses || 1)) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Button
                onClick={() => setIsExpenseModalOpen(true)}
                className="w-full bg-amber-600 hover:bg-amber-500 text-white mt-4 text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add New Expense Voucher
              </Button>
            </div>
          </div>

          {/* Recorded Hospital Expense Vouchers Table */}
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
            <div className="p-4 border-b border-border flex justify-between items-center bg-muted/40">
              <div>
                <h4 className="font-bold text-sm">Daily Cash & Bank Expense Vouchers</h4>
                <p className="text-xs text-muted-foreground">Authorized petty cash and vendor disbursements</p>
              </div>
              <Button
                size="sm"
                onClick={() => setIsExpenseModalOpen(true)}
                className="bg-amber-600 hover:bg-amber-500 text-white text-xs h-8"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Record Expense
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/60 text-muted-foreground text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Voucher No</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Description</th>
                    <th className="py-2.5 px-4">Paid To</th>
                    <th className="py-2.5 px-4">Mode</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-muted-foreground text-xs">
                        No expense vouchers recorded for {selectedDate}.
                      </td>
                    </tr>
                  ) : (
                    expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-muted/30 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-foreground">
                          {exp.voucherNo}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded text-xs bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-medium">
                            {exp.category.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-medium text-foreground">
                          {exp.description}
                          {exp.receiptRef && (
                            <span className="text-xs text-muted-foreground ml-1.5 font-mono">
                              (Ref: {exp.receiptRef})
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-muted-foreground text-xs">
                          {exp.paidTo}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {exp.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-amber-700 dark:text-amber-400">
                          ₹{exp.amount.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteExpense(exp.id)}
                            disabled={deletingExpenseId === exp.id}
                            className="h-7 w-7 p-0 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* TAB 3: MONEY ACCOUNTS & CASH DRAWER AUDIT */}
      {/* ======================================================== */}
      {activeTab === 'money' && (
        <div className="space-y-6">
          {/* Cash Drawer Reconciliation Summary */}
          <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-6 rounded-2xl shadow-xl border border-slate-700 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-700 pb-3">
              <div className="flex items-center gap-2">
                <DollarSign className="w-6 h-6 text-emerald-400" />
                <h3 className="text-lg font-bold">Physical Cash Drawer Audit & Reconciliation</h3>
              </div>
              <div className="text-xs text-slate-300">
                Opening Float: <span className="font-mono text-emerald-300 font-bold">₹{cashbook.openingCash.toFixed(2)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="text-xs text-slate-400">Cash Receipts (Today)</p>
                <p className="text-xl font-bold font-mono text-emerald-400 mt-1">
                  + ₹{cashbook.cashInflow.toFixed(2)}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Paid invoices + Cash IPD deposits</p>
              </div>

              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="text-xs text-slate-400">Cash Disbursed (Today)</p>
                <p className="text-xl font-bold font-mono text-rose-400 mt-1">
                  - ₹{cashbook.cashOutflow.toFixed(2)}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">Petty cash & vouchers</p>
              </div>

              <div className="p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/30">
                <p className="text-xs text-emerald-300">Expected Closing Cash</p>
                <p className="text-xl font-bold font-mono text-emerald-300 mt-1">
                  ₹{cashbook.expectedClosingCash.toFixed(2)}
                </p>
                <p className="text-[10px] text-emerald-200/70 mt-0.5">Opening + Inflows - Outflows</p>
              </div>

              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <p className="text-xs text-slate-400">Actual Counted Physical Cash</p>
                <p className="text-xl font-bold font-mono text-white mt-1">
                  {closure ? `₹${closure.actualCashCounted.toFixed(2)}` : 'Pending Count'}
                </p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {closure ? `Variance: ${closure.cashVariance >= 0 ? `+₹${closure.cashVariance.toFixed(2)}` : `-₹${Math.abs(closure.cashVariance).toFixed(2)}`}` : 'Click Close & Seal to verify'}
                </p>
              </div>
            </div>

            {!isClosed && (
              <div className="flex justify-end pt-2">
                <Button
                  onClick={() => setIsClosureModalOpen(true)}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs"
                >
                  <ShieldCheck className="w-4 h-4 mr-1.5" />
                  Perform Physical Cash Count & Seal Daybook
                </Button>
              </div>
            )}
          </div>

          {/* Money Inflow/Outflow Filter Bar */}
          <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-card p-3 rounded-xl border border-border">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
              <Input
                placeholder="Search reference, patient, payee..."
                value={moneySearch}
                onChange={(e) => setMoneySearch(e.target.value)}
                className="pl-9 h-9 text-sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                {(['ALL', 'INFLOW', 'OUTFLOW'] as const).map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={moneyTypeFilter === m ? 'default' : 'outline'}
                    onClick={() => setMoneyTypeFilter(m)}
                    className={`h-8 text-xs ${
                      moneyTypeFilter === m ? 'bg-emerald-600 hover:bg-emerald-500 text-white' : ''
                    }`}
                  >
                    {m === 'ALL' ? 'All Movements' : m === 'INFLOW' ? 'Inflows (Receipts)' : 'Outflows (Expenses)'}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                {(['ALL', 'Cash', 'UPI', 'Card'] as const).map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={moneyMethodFilter === mode ? 'default' : 'outline'}
                    onClick={() => setMoneyMethodFilter(mode)}
                    className={`h-8 text-xs ${
                      moneyMethodFilter === mode ? 'bg-slate-700 text-white' : ''
                    }`}
                  >
                    {mode}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Transactions Ledger Table */}
          <div className="bg-card rounded-xl border border-border overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-muted/70 text-muted-foreground text-xs uppercase font-semibold">
                  <tr>
                    <th className="py-3 px-4">Time</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Ref #</th>
                    <th className="py-3 px-4">Patient / Payee</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-right">Inflow (+)</th>
                    <th className="py-3 px-4 text-right">Outflow (-)</th>
                    <th className="py-3 px-4">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredMoneyItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-muted-foreground">
                        <Receipt className="w-10 h-10 mx-auto mb-2 opacity-30" />
                        <p className="font-medium">No monetary transactions recorded for {selectedDate}</p>
                      </td>
                    </tr>
                  ) : (
                    filteredMoneyItems.map((tx) => {
                      const isInflow = tx.type === 'INFLOW_INVOICE' || tx.type === 'INFLOW_DEPOSIT';
                      return (
                        <tr key={tx.id} className="hover:bg-muted/40 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-muted-foreground">
                            {tx.time}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                tx.type === 'INFLOW_INVOICE'
                                  ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                                  : tx.type === 'INFLOW_DEPOSIT'
                                  ? 'bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300'
                                  : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              {tx.type.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono font-bold text-foreground">
                            {tx.referenceNo}
                          </td>
                          <td className="py-3 px-4 font-medium text-foreground">
                            {tx.entityName}
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-xs bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                              {tx.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {isInflow ? `+₹${tx.amount.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                            {!isInflow ? `-₹${tx.amount.toFixed(2)}` : '—'}
                          </td>
                          <td className="py-3 px-4 text-xs text-muted-foreground max-w-xs truncate">
                            {tx.details}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      <RecordExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        selectedDate={selectedDate}
        onSuccess={() => reloadReport()}
      />

      <DaybookClosureModal
        isOpen={isClosureModalOpen}
        onClose={() => setIsClosureModalOpen(false)}
        date={selectedDate}
        openingCash={cashbook.openingCash}
        cashInflow={cashbook.cashInflow}
        cashOutflow={cashbook.cashOutflow}
        expectedClosingCash={cashbook.expectedClosingCash}
        onSuccess={() => reloadReport()}
      />

      <OfficialDaybookPrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        report={report}
      />
    </div>
  );
}
