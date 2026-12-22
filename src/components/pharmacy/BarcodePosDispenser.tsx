'use client';

import React, { useState, useTransition, useEffect, useCallback } from 'react';
import { ScanLine, ShoppingCart, Trash2, Plus, Minus, CheckCircle2, AlertTriangle, Receipt, Printer, CreditCard, Banknote, QrCode, Search, User }  from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { quickPointOfSaleDispenseAction, searchBarcodeAction } from '@/app/pharmacy/actions';
import { searchBrandWithGenericAction, searchGenericWithBrandAction } from '@/app/pharmacy/actions';
import { InStockBatch } from '@/lib/pharmacy/brand-generic-engine';
import { BarcodeScannerModal } from './BarcodeScannerModal';

interface PosCartItem {
  inventoryId: number;
  medicineName: string;
  brandName?: string;
  genericName?: string;
  batchNo: string;
  expiryDate: string;
  quantity: number;
  maxAvailable: number;
  unitPrice: number;
}

interface BarcodePosDispenserProps {
  initialItemToAdd?: InStockBatch | null;
  onClearInitialItem?: () => void;
}

export function BarcodePosDispenser({ initialItemToAdd, onClearInitialItem }: BarcodePosDispenserProps = {}) {
  const [cart, setCart] = useState<PosCartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'DUE'>('CASH');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [notes, setNotes] = useState('');

  // Barcode / Search Input State
  const [searchInput, setSearchInput] = useState('');
  const [searchResults, setSearchResults] = useState<InStockBatch[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [completedBill, setCompletedBill] = useState<{
    billId: number;
    totalAmount: number;
    items: PosCartItem[];
    customerName: string;
    customerPhone: string;
    paymentMode: string;
    date: string;
  } | null>(null);

  const addToCart = useCallback((batch: InStockBatch) => {
    setErrorMsg(null);
    setCart((prev) => {
      const existingIdx = prev.findIndex((item) => item.inventoryId === batch.id);
      if (existingIdx >= 0) {
        const item = prev[existingIdx];
        if (item.quantity >= batch.quantityInStock) {
          setErrorMsg(`Cannot add more. Only ${batch.quantityInStock} units in stock for Batch ${batch.batchNo}.`);
          return prev;
        }
        const updated = [...prev];
        updated[existingIdx] = { ...item, quantity: item.quantity + 1 };
        return updated;
      }

      if (batch.quantityInStock <= 0) {
        setErrorMsg(`Item ${batch.medicineName} is Out of Stock!`);
        return prev;
      }

      return [
        ...prev,
        {
          inventoryId: batch.id,
          medicineName: batch.medicineName,
          brandName: batch.brandName || undefined,
          genericName: batch.genericName || undefined,
          batchNo: batch.batchNo,
          expiryDate: batch.expiryDate,
          quantity: 1,
          maxAvailable: batch.quantityInStock,
          unitPrice: batch.sellingPrice || batch.mrp,
        },
      ];
    });
    setSearchInput('');
    setSearchResults([]);
  }, []);

  const handleBarcodeScanned = useCallback(async (scannedCode: string) => {
    const clean = scannedCode.trim();
    if (!clean) return;

    startTransition(async () => {
      const matches = await searchBarcodeAction(clean);
      if (matches.length > 0) {
        addToCart(matches[0]);
      } else {
        setSearchInput(clean);
      }
    });
  }, [addToCart]);

  // USB Barcode Scanner hardware listener
  useEffect(() => {
    let buffer = '';
    let lastKeyTime = Date.now();

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't intercept if user is typing in standard inputs
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        return;
      }

      const currentTime = Date.now();
      if (currentTime - lastKeyTime > 100) {
        buffer = '';
      }
      lastKeyTime = currentTime;

      if (e.key === 'Enter') {
        if (buffer.length >= 3) {
          handleBarcodeScanned(buffer);
          buffer = '';
        }
      } else if (e.key.length === 1) {
        buffer += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleBarcodeScanned]);

  // Search medicines
  useEffect(() => {
    const q = searchInput.trim();
    if (!q || q.length < 2) {
      const timer = setTimeout(() => setSearchResults([]), 0);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      startTransition(async () => {
        // First try barcode lookup
        const barcodeMatches = await searchBarcodeAction(q);
        if (barcodeMatches.length > 0) {
          setSearchResults(barcodeMatches);
          return;
        }

        // Try brand search
        const brandRes = await searchBrandWithGenericAction(q);
        const batches: InStockBatch[] = [];
        brandRes.forEach((r) => {
          batches.push(...r.exactBrandStock);
          batches.push(...r.allSubstitutes);
        });

        if (batches.length > 0) {
          setSearchResults(batches.slice(0, 10));
        } else {
          // Try generic search
          const genRes = await searchGenericWithBrandAction(q);
          const genBatches: InStockBatch[] = [];
          genRes.forEach((g) => {
            g.inStockBrands.forEach((b) => genBatches.push(...b.batches));
            genBatches.push(...g.inStockGenerics);
          });
          setSearchResults(genBatches.slice(0, 10));
        }
      });
    }, 200);

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!initialItemToAdd) return;
    const timer = setTimeout(() => {
      addToCart(initialItemToAdd);
      if (onClearInitialItem) {
        onClearInitialItem();
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [initialItemToAdd, addToCart, onClearInitialItem]);

  const updateQuantity = (inventoryId: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.inventoryId === inventoryId) {
            const newQty = item.quantity + delta;
            if (newQty > item.maxAvailable) {
              setErrorMsg(`Maximum stock available is ${item.maxAvailable}`);
              return item;
            }
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as PosCartItem[]
    );
  };

  const removeFromCart = (inventoryId: number) => {
    setCart((prev) => prev.filter((item) => item.inventoryId !== inventoryId));
  };

  // Cart financial totals
  const subtotal = cart.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const netTotal = Math.max(0, subtotal - (discountAmount || 0));

  const handleCheckout = () => {
    if (cart.length === 0) {
      setErrorMsg('Cart is empty.');
      return;
    }
    setErrorMsg(null);

    startTransition(async () => {
      const res = await quickPointOfSaleDispenseAction({
        customerName: customerName || 'Walk-in Customer',
        customerPhone: customerPhone || undefined,
        items: cart.map((i) => ({
          inventoryId: i.inventoryId,
          medicineName: i.medicineName,
          brandName: i.brandName,
          batchNo: i.batchNo,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        paymentMode,
        discountAmount,
        notes,
      });

      if (res.success && res.billId) {
        setCompletedBill({
          billId: res.billId,
          totalAmount: res.totalAmount || netTotal,
          items: [...cart],
          customerName: customerName || 'Walk-in Patient',
          customerPhone: customerPhone || 'N/A',
          paymentMode,
          date: new Date().toLocaleString(),
        });
        setCart([]);
        setCustomerName('');
        setCustomerPhone('');
        setDiscountAmount(0);
        setNotes('');
      } else {
        setErrorMsg(res.error || 'Failed to complete transaction.');
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* POS Top Terminal Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Search, Scanner & Cart */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="border-slate-200 shadow-xs bg-white">
            <CardHeader className="p-4 pb-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm font-bold flex items-center gap-2 text-slate-900">
                  <ScanLine className="w-4 h-4 text-emerald-600" />
                  Barcode &amp; Fast Drug Lookup
                </CardTitle>
                <p className="text-[11px] text-slate-500">
                  Scan barcode with USB hand-scanner or camera, or search by brand/generic.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsScannerOpen(true)}
                  className="h-8 text-xs gap-1.5 border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100"
                >
                  <ScanLine className="w-3.5 h-3.5 text-emerald-600" /> Camera Scanner
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Scan barcode or type medicine/brand name..."
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  className="pl-9 bg-slate-50 text-xs h-10 font-medium"
                />
              </div>

              {/* Instant Search Dropdown Results */}
              {searchResults.length > 0 && (
                <div className="bg-white border rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y text-xs">
                  {searchResults.map((b) => (
                    <div
                      key={b.id}
                      className="p-3 hover:bg-emerald-50/70 transition-colors flex items-center justify-between cursor-pointer"
                      onClick={() => addToCart(b)}
                    >
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{b.medicineName}</span>
                          {b.brandName && (
                            <span className="text-[10px] bg-indigo-100 text-indigo-800 font-bold px-1.5 py-0.2 rounded">
                              {b.brandName}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Batch: <strong>{b.batchNo}</strong> • Exp: {b.expiryDate} {b.rackLocation ? `• Loc: ${b.rackLocation}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-emerald-700">₹{b.sellingPrice}</div>
                        <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded font-mono ${b.isLowStock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {b.quantityInStock} in stock
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
                  <span>{errorMsg}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Cart Table */}
          <Card className="border-slate-200 shadow-xs bg-white">
            <CardHeader className="p-4 pb-2 border-b flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-emerald-600" />
                Dispensing Cart ({cart.length} items)
              </CardTitle>
              {cart.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setCart([])}
                  className="text-xs text-red-600 hover:text-red-700 h-7"
                >
                  Clear Cart
                </Button>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {cart.length === 0 ? (
                <div className="text-center py-12 text-slate-400 space-y-2">
                  <ShoppingCart className="w-10 h-10 mx-auto text-slate-300 opacity-60" />
                  <p className="text-xs font-semibold text-slate-600">Cart is empty</p>
                  <p className="text-[11px] text-slate-400">Scan barcodes or search medicines above to add items to cart.</p>
                </div>
              ) : (
                <div className="divide-y text-xs">
                  {cart.map((item) => (
                    <div key={item.inventoryId} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <div className="font-bold text-slate-900">{item.medicineName}</div>
                        <div className="text-[10px] text-slate-500">
                          {item.brandName ? `Brand: ${item.brandName} • ` : ''}Batch: {item.batchNo} • Exp: {item.expiryDate}
                        </div>
                        <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                          ₹{item.unitPrice} per unit
                        </div>
                      </div>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.inventoryId, -1)}
                          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-bold font-mono text-sm">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.inventoryId, 1)}
                          className="w-6 h-6 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Line Item Total */}
                      <div className="w-20 text-right font-bold text-slate-900 text-sm">
                        ₹{(item.quantity * item.unitPrice).toFixed(2)}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.inventoryId)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right 1 Col: Customer Details & Checkout Console */}
        <div className="space-y-4">
          <Card className="border-slate-200 shadow-xs bg-white">
            <CardHeader className="p-4 pb-3 border-b">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" />
                Customer &amp; Billing Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Customer / Patient Name
                </label>
                <Input
                  placeholder="Walk-in Customer"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="bg-slate-50 text-xs h-8"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Mobile Number (for SMS / WhatsApp receipt)
                </label>
                <Input
                  placeholder="e.g. 9876543210"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="bg-slate-50 text-xs h-8 font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Payment Mode
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['CASH', 'UPI', 'CARD', 'DUE'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      className={`p-2 rounded-lg border text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                        paymentMode === mode
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                      }`}
                    >
                      {mode === 'CASH' && <Banknote className="w-3.5 h-3.5" />}
                      {mode === 'UPI' && <QrCode className="w-3.5 h-3.5" />}
                      {mode === 'CARD' && <CreditCard className="w-3.5 h-3.5" />}
                      {mode === 'DUE' && <span>⏳</span>}
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Discount Amount (₹)
                </label>
                <Input
                  type="number"
                  min="0"
                  value={discountAmount || ''}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  placeholder="0.00"
                  className="bg-slate-50 text-xs h-8 font-mono"
                />
              </div>

              {/* Price Calculation Summary */}
              <div className="bg-slate-50 rounded-xl p-3 border space-y-1.5">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span className="font-mono">₹{subtotal.toFixed(2)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount:</span>
                    <span className="font-mono">-₹{discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="pt-2 border-t flex justify-between items-center text-sm font-black text-slate-900">
                  <span>Total Payable:</span>
                  <span className="text-base text-emerald-700 font-mono">₹{netTotal.toFixed(2)}</span>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleCheckout}
                disabled={cart.length === 0 || isPending}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 shadow-md gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                {isPending ? 'Processing Sale...' : `Complete Sale & Print Bill (₹${netTotal.toFixed(2)})`}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Completed Sale / Print Invoice Slip Modal */}
      {completedBill && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="text-center pb-3 border-b">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto mb-2">
                <Receipt className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-black text-slate-900">Sale Completed</h3>
              <p className="text-xs text-slate-500">Invoice #{completedBill.billId} • {completedBill.date}</p>
            </div>

            <div className="text-xs space-y-2 border-b pb-3">
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-bold text-slate-900">{completedBill.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Payment Mode:</span>
                <span className="font-bold text-emerald-700">{completedBill.paymentMode}</span>
              </div>
            </div>

            <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
              {completedBill.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-slate-700">
                  <span>{item.medicineName} x {item.quantity}</span>
                  <span className="font-mono">₹{(item.quantity * item.unitPrice).toFixed(2)}</span>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t flex justify-between text-sm font-black text-slate-900">
              <span>Total Paid:</span>
              <span className="text-emerald-700 font-mono">₹{completedBill.totalAmount.toFixed(2)}</span>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCompletedBill(null)}
                className="flex-1 text-xs"
              >
                Close
              </Button>
              <Button
                size="sm"
                onClick={() => window.print()}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" /> Print Receipt
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onScan={handleBarcodeScanned}
        title="POS Barcode Scanner"
        description="Point camera at medicine barcode to automatically add it to the cart."
      />
    </div>
  );
}
