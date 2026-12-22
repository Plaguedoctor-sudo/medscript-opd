'use client';

import { useState }  from 'react';
import { Card, CardContent }  from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Receipt, Download, CreditCard, FileText, DollarSign } from 'lucide-react';
import { toast } from '@/components/ui/toast';
import { generateConsolidatedInvoice } from '@/app/actions/billing/consolidated-billing-actions';

export default function BillingStatement({ admissionId, patientName }: { admissionId: number, patientName: string }) {
  interface InvoiceLineItem {
    description: string;
    category: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }
  type Invoice = NonNullable<Awaited<ReturnType<typeof generateConsolidatedInvoice>>['invoice']>;
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleGenerateBill() {
    setLoading(true);
    try {
      const result = await generateConsolidatedInvoice(admissionId);
      if (result.success) {
        setInvoice(result.invoice);
        toast.show({ title: "Invoice Generated Successfully", type: "success" });
      }
    } catch {
      toast.show({ title: "Billing Error", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  if (!invoice) {
    return (
      <Card className="border-dashed border-2 py-12 text-center space-y-4">
        <div className="mx-auto w-12 h-12 bg-slate-100 rounded-full flex items-center justify-center">
          <Receipt className="w-6 h-6 text-slate-400" />
        </div>
        <div>
          <h3 className="text-lg font-semibold">No Invoice Generated</h3>
          <p className="text-slate-500 text-sm">Consolidate all bed, pharmacy, and lab charges into a final bill.</p>
        </div>
        <Button
          onClick={handleGenerateBill}
          disabled={loading}
          className="gap-2 bg-blue-600 hover:bg-blue-700"
        >
          {loading ? "Calculating..." : <><DollarSign className="w-4 h-4" /> Generate Consolidated Bill</>}
        </Button>
      </Card>
    );
  }

  const items = JSON.parse(invoice.items) as InvoiceLineItem[];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-blue-100 rounded-lg">
            <FileText className="w-6 h-6 text-blue-600" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900">Patient Billing Statement</h2>
            <p className="text-sm text-slate-500">{patientName} • Admission #{admissionId}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2">
            <Download className="w-4 h-4" /> PDF
          </Button>
          <Button size="sm" className="gap-2 bg-emerald-600 hover:bg-emerald-700">
            <CreditCard className="w-4 h-4" /> Pay Now
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden border-slate-200">
        <div className="bg-slate-50 p-6 border-b flex justify-between items-center">
          <div>
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Invoice Number</div>
            <div className="text-lg font-mono font-bold text-slate-900">{invoice.invoiceNo}</div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Status</div>
            <Badge variant="warning" className="text-amber-700 bg-amber-100 border-amber-200">
              {invoice.paymentStatus}
            </Badge>
          </div>
        </div>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow>
                <TableHead className="pl-6">Description</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead className="text-right pr-6">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell className="pl-6 font-medium">{item.description}</TableCell>
                  <TableCell>
                    <span className="text-[10px] font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                      {item.category}
                    </span>
                  </TableCell>
                  <TableCell>{item.quantity}</TableCell>
                  <TableCell>₹{item.unitPrice.toLocaleString()}</TableCell>
                  <TableCell className="text-right pr-6 font-semibold">₹{item.total.toLocaleString()}</TableCell>
                </TableRow>
              ))}
              <TableRow className="bg-slate-50/30">
                <TableCell colSpan={4} className="text-right font-medium py-4">Subtotal</TableCell>
                <TableCell className="text-right pr-6 py-4 font-semibold">₹{invoice.subtotal.toLocaleString()}</TableCell>
              </TableRow>
              <TableRow className="bg-slate-50/30">
                <TableCell colSpan={4} className="text-right font-medium py-4">GST (5%)</TableCell>
                <TableCell className="text-right pr-6 py-4 font-semibold">₹{(invoice.tax ?? 0).toLocaleString()}</TableCell>
              </TableRow>
              <TableRow className="bg-blue-50/50">
                <TableCell colSpan={4} className="text-right font-bold text-blue-900 py-4 text-lg">Grand Total</TableCell>
                <TableCell className="text-right pr-6 py-4 font-bold text-blue-900 text-lg">₹{invoice.totalAmount.toLocaleString()}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
