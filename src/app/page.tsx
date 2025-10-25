"use client";

import { useMemo, useRef, useState, useEffect } from "react";
import Link from "next/link";

type LineItem = {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
};

type Party = {
  name: string;
  company: string;
  address: string;
  phone: string;
  email: string;
};

export default function GripZone() {
  const printRef = useRef<HTMLDivElement | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [showLogin, setShowLogin] = useState(true);
  const [invoiceNumber, setInvoiceNumber] = useState("INV-2025-001");
  const [issueDate, setIssueDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [abn, setAbn] = useState("XX XXX XXX XXX");
  const [companyEmail, setCompanyEmail] = useState("123@gmail.com");
  const [companyPhone, setCompanyPhone] = useState("XXXXXXXXXX");
  const [companyAddress, setCompanyAddress] = useState("123 Tool St, Sydney NSW 2000, Australia");
  const [billTo, setBillTo] = useState<Party>({ 
    name: "Client Name", 
    company: "Company Name",
    address: "123 St, Sydney 2000, Australia",
    phone: "xxxxxxxxxx",
    email: "123@gmail.com"
  });
  const [deliveryCharge, setDeliveryCharge] = useState<number>(0);
  const [items, setItems] = useState<LineItem[]>([
    { id: crypto.randomUUID(), description: "Customized label (Size:34x68-105)", quantity: 1, unitPrice: 19, taxRate: 0 },
    { id: crypto.randomUUID(), description: "Customized label (Size:24x64-110)", quantity: 1, unitPrice: 19, taxRate: 0 },
    { id: crypto.randomUUID(), description: "Customizedlabel (Size:34x99-70)", quantity: 2, unitPrice: 19, taxRate: 0 },
  ]);

  // Admin password - change this to your desired password
  const ADMIN_PASSWORD = "gripzone2025";

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (password === ADMIN_PASSWORD) {
      setIsAuthenticated(true);
      setShowLogin(false);
      setPassword("");
    } else {
      alert("Invalid password! Access denied.");
      setPassword("");
    }
  }

  function handleLogout() {
    setIsAuthenticated(false);
    setShowLogin(true);
  }

  const totals = useMemo(() => {
    const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
    const taxByRate = items.reduce<Record<string, number>>((acc, it) => {
      const base = it.quantity * it.unitPrice;
      const t = (base * it.taxRate) / 100;
      acc[it.taxRate] = (acc[it.taxRate] ?? 0) + t;
      return acc;
    }, {});
    const totalTax = Object.values(taxByRate).reduce((s, v) => s + v, 0);
    const grand = subtotal + totalTax + deliveryCharge;
    return { subtotal, taxByRate, totalTax, grand };
  }, [items, deliveryCharge]);

  function updateItem(id: string, patch: Partial<LineItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function addItem() {
    setItems((prev) => [
      ...prev,
      { id: crypto.randomUUID(), description: "", quantity: 1, unitPrice: 0, taxRate: 0 },
    ]);
  }

  function removeItem(id: string) {
    setItems((prev) => prev.filter((it) => it.id !== id));
  }

  function handlePrint() {
    const node = printRef.current;
    if (!node) {
      window.print();
      return;
    }
    const wnd = window.open("", "_blank", "width=900,height=1200");
    if (!wnd) return;
    wnd.document.write(`<!doctype html><html><head><title>Invoice ${invoiceNumber}</title>
      <link rel="stylesheet" href="/src/app/globals.css" />
      <style>
        @page{size:A4;margin:8mm}
        body{font-family:Arial,Helvetica,sans-serif;padding:0;margin:0}
        #print-area{box-shadow:none}
        .bg-amber-500{
        margin-top:0 !important;
        padding:5px 12px !important;
        display:flex !important;
        align-items:center !important;
        justify-content: space-between !important}
        .pt-2{padding:4px !important}
        .mt-6{margin:12px !important}
      </style>
    </head><body>${node.outerHTML}</body></html>`);
    wnd.document.close();
    wnd.focus();
    wnd.print();
  }

  async function handleSavePdf() {
    try {
      const node = printRef.current;
      if (!node) {
        alert("Invoice content not found");
        return;
      }
      
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");
      
      // Hide buttons before capturing
      const buttons = node.querySelectorAll('.no-print');
      buttons.forEach(button => {
        (button as HTMLElement).style.display = 'none';
      });

      // Enhanced canvas options for better quality
      const canvas = await html2canvas(node, { 
        scale: 3, // Higher scale for better quality
        backgroundColor: "#ffffff",
        useCORS: true,
        allowTaint: true,
        logging: false,
        width: node.scrollWidth,
        height: node.scrollHeight,
        scrollX: 0,
        scrollY: 0,
        windowWidth: 1200,
        windowHeight: 1600
      });

      // Restore buttons after capturing
      buttons.forEach(button => {
        (button as HTMLElement).style.display = '';
      });
      
      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdf = new jsPDF({ 
        unit: "mm", 
        format: "a4",
        orientation: "portrait"
      });
      
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pageWidth - 16; // 8mm margin on each side
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      // Check if image fits on one page
      if (imgHeight <= pageHeight - 16) {
        // Single page
        pdf.addImage(imgData, "PNG", 8, 8, imgWidth, imgHeight);
      } else {
        // Multiple pages
        const totalPages = Math.ceil(imgHeight / (pageHeight - 16));
        for (let i = 0; i < totalPages; i++) {
          if (i > 0) pdf.addPage();
          const yOffset = -i * (pageHeight - 16);
          pdf.addImage(imgData, "PNG", 8, yOffset + 8, imgWidth, imgHeight);
        }
      }
      
      // Save the PDF
      pdf.save(`invoice-${invoiceNumber}.pdf`);
    } catch (error) {
      console.error("Error generating PDF:", error);
      alert("Error generating PDF. Please try again.");
    }
  }

  // Show login form if not authenticated
  if (showLogin && !isAuthenticated) {
    return (
      <main className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="bg-white p-8 rounded-lg shadow-md w-96">
          <div className="text-center mb-6">
            <h1 className="text-2xl font-bold text-gray-900">GRIPZONE Admin Access</h1>
            <p className="text-gray-600 mt-2">Enter password to access invoice generator</p>
          </div>
          <form onSubmit={handleLogin}>
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Admin Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Enter admin password"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Login
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-6 p-6">
        {/* Form */}
        <section className="bg-white rounded-lg shadow-sm p-6 no-print">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-lg font-semibold">GRIPZONE Invoice Builder</h1>
            <div className="flex gap-3">
              <button 
                onClick={handleLogout}
                className="text-xs text-red-600 hover:underline"
              >
                Logout
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <label className="col-span-1">
              <span className="text-xs font-medium">Invoice No.</span>
              <input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 gap-4 col-span-1">
              <label>
                <span className="text-xs font-medium">Issue date</span>
                <input type="date" value={issueDate} onChange={(e) => setIssueDate(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
              </label>
              <label>
                <span className="text-xs font-medium">Due date</span>
                <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
              </label>
            </div>
          </div>

          <h2 className="mt-6 font-semibold">Company Details</h2>
          <div className="grid grid-cols-2 gap-4">
            <label className="col-span-2">
              <span className="text-xs font-medium">Company Address</span>
              <input value={companyAddress} onChange={(e) => setCompanyAddress(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label>
              <span className="text-xs font-medium">ABN</span>
              <input value={abn} onChange={(e) => setAbn(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label>
              <span className="text-xs font-medium">Phone</span>
              <input value={companyPhone} onChange={(e) => setCompanyPhone(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label className="col-span-2">
              <span className="text-xs font-medium">Email</span>
              <input value={companyEmail} onChange={(e) => setCompanyEmail(e.target.value)} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
          </div>

          <h2 className="mt-6 font-semibold">Bill To</h2>
          <div className="grid grid-cols-2 gap-4">
            <label>
              <span className="text-xs font-medium">Client Name</span>
              <input value={billTo.name} onChange={(e) => setBillTo({ ...billTo, name: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label>
              <span className="text-xs font-medium">Company Name</span>
              <input value={billTo.company} onChange={(e) => setBillTo({ ...billTo, company: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label className="col-span-2">
              <span className="text-xs font-medium">Client Address</span>
              <input value={billTo.address} onChange={(e) => setBillTo({ ...billTo, address: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label>
              <span className="text-xs font-medium">Phone</span>
              <input value={billTo.phone} onChange={(e) => setBillTo({ ...billTo, phone: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
            <label>
              <span className="text-xs font-medium">Email</span>
              <input value={billTo.email} onChange={(e) => setBillTo({ ...billTo, email: e.target.value })} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
          </div>

          <h2 className="mt-6 font-semibold">Items</h2>
          <div className="space-y-3">
            {items.map((it) => (
              <div key={it.id} className="grid grid-cols-12 gap-2 items-end">
                <label className="col-span-6">
                  <span className="text-xs font-medium">Description</span>
                  <select value={it.description} onChange={(e) => updateItem(it.id, { description: e.target.value })} className="mt-1 w-full rounded border px-3 py-2">
                    <option value="">Select Product</option>
                    <option value="Customized label (Size:34x68-105)">Customized label (Size:34x68-105)</option>
                    <option value="Customized label (Size:24x64-110)">Customized label (Size:24x64-110)</option>
                    <option value="Customizedlabel (Size:34x99-70)">Customizedlabel (Size:34x99-70)</option>
                  </select>
                </label>
                <label className="col-span-2">
                  <span className="text-xs font-medium">Qty</span>
                  <input type="number" min={0} value={it.quantity} onChange={(e) => updateItem(it.id, { quantity: Number(e.target.value) })} className="mt-1 w-full rounded border px-3 py-2" />
                </label>
                <label className="col-span-2">
                  <span className="text-xs font-medium">Unit Price</span>
                  <input type="number" min={0} value={it.unitPrice} onChange={(e) => updateItem(it.id, { unitPrice: Number(e.target.value) })} className="mt-1 w-full rounded border px-3 py-2" />
                </label>
                <label className="col-span-1">
                  <span className="text-xs font-medium">Tax %</span>
                  <input type="number" min={0} value={it.taxRate} onChange={(e) => updateItem(it.id, { taxRate: Number(e.target.value) })} className="mt-1 w-full rounded border px-3 py-2" />
                </label>
                <button onClick={() => removeItem(it.id)} className="col-span-1 h-10 rounded bg-red-50 text-red-600 text-sm hover:bg-red-100">Del</button>
              </div>
            ))}
            <button onClick={addItem} className="rounded bg-gray-900 text-white px-3 py-2 text-sm">Add item</button>
          </div>

          <div className="mt-6">
            <label>
              <span className="text-xs font-medium">Delivery Charges</span>
              <input type="number" min={0} value={deliveryCharge} onChange={(e) => setDeliveryCharge(Number(e.target.value))} className="mt-1 w-full rounded border px-3 py-2" />
            </label>
          </div>
        </section>

        {/* GRIPZONE Invoice Preview */}
        <section id="print-area" ref={printRef} className="bg-white rounded-lg shadow-sm p-0 overflow-hidden">
          {/* Header */}
          <div className="p-2">
            <div className="mb-2">
              <div className="flex items-center gap-2 mb-1">
                <img src="/logo.png" alt="GRIPZONE TOOLS" className="h-28 w-28 object-contain" />
              </div>
              <div className="flex justify-between items-start">
                <div>
                  <div className="text-xs text-gray-700 mb-1">{companyAddress}</div>
                  <div className="text-xs">ABN: {abn}</div>
                  <div className="text-xs">EMAIL: {companyEmail}</div>
                  <div className="text-xs">PHONE: {companyPhone}</div>
                  <div className="mt-1 text-xs">INVOICE # {invoiceNumber}</div>
                  <div className="text-xs">ISSUE DATE: {new Date(issueDate).toLocaleDateString('en-GB')}</div>
                  <div className="text-xs">DUE DATE: {new Date(dueDate).toLocaleDateString('en-GB')}</div>
                </div>
                <div className="border-2 border-amber-500 p-3 w-64">
                  <div className="text-sm font-bold text-black mb-2">BILLED TO:</div>
                  <div className="text-xs">CLIENT NAME: {billTo.name}</div>
                  <div className="text-xs">COMPANY NAME: {billTo.company}</div>
                  <div className="text-xs">CLIENT ADDRESS: {billTo.address}</div>
                  <div className="text-xs">PHONE: {billTo.phone}</div>
                  <div className="text-xs">EMAIL: {billTo.email}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Orange Separator */}
          <div className="bg-amber-500 h-1 w-full"></div>

          {/* Table */}
          <div className="pt-2 pb-2 px-2">
            <table className="w-full h-10 text-xs">
                <thead className="bg-amber-500 text-white">
                  <tr>
                    <th className="text-left py-3 px-4 font-bold text-xs">DESCRIPTION</th>
                    <th className="text-center py-3 px-4 font-bold text-xs">QTY</th>
                    <th className="text-center py-3 px-4 font-bold text-xs">UNIT PRICE (EX. GST)</th>
                    <th className="text-center py-3 px-4 font-bold text-xs">TOTAL (INC. GST)</th>
                  </tr>
                </thead>
              <tbody>
                {items.map((it, index) => {
                  const amount = it.quantity * it.unitPrice;
                  const gstAmount = (amount * it.taxRate) / 100;
                  return (
                    <tr key={it.id} className="border-b border-gray-200">
                      <td className="py-3 px-4">
                        <div className="font-medium text-xs">{it.description}</div>
                      </td>
                      <td className="py-3 px-4 text-center text-xs">{it.quantity}</td>
                      <td className="py-3 px-4 text-center text-xs">${it.unitPrice.toFixed(2)}</td>
                      <td className="py-3 px-4 text-center font-medium text-xs">${amount.toFixed(2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Totals */}
            <div className="mt-6 flex justify-end mr-11">
              <div className="w-64">
                <div className="space-y-3">
                  <div className="flex justify-between text-xs border-b border-gray-200 pb-2">
                    <span className="font-semibold">Subtotal:</span>
                    <span className="font-medium">${totals.subtotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs border-b border-gray-200 pb-2">
                    <span>Delivery Charges:</span>
                    <span>${deliveryCharge.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-xs border-b border-gray-200 pb-2">
                    <span>GST:</span>
                    <span>${totals.totalTax.toFixed(2)}</span>
                  </div>
                    <div 
                      className="bg-amber-500 w-72 text-white text-center py-2 px-4 rounded-md shadow-sm"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        paddingLeft: '20',
                        padding: '8px 16px',
                        minHeight: '40px'
                      }}
                    >
                      <span style={{ fontWeight: 'bold', fontSize: '16px' }}>TOTAL AMOUNT</span>
                      <span style={{ fontWeight: 'bold', fontSize: '16px' }}>${totals.grand.toFixed(2)}</span>
                    </div>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="p-4 bg-gray-50 no-print">
            <div className="mt-3 flex gap-3">
              {/* <button onClick={handlePrint} className="rounded bg-black text-white px-3 py-1 text-xs">Print</button> */}
              <button onClick={handleSavePdf} className="rounded bg-amber-500 hover:bg-amber-600 text-white px-3 py-1 text-xs">Save as PDF</button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
