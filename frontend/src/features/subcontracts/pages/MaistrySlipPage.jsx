import React, { useEffect, useState, useMemo } from 'react';
import {
  HardHat, Save, Send, Printer, FileText, FileSpreadsheet, RefreshCw, Plus, FolderOpen, Trash2, Zap, Calendar,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { maistrySlipsApi, sitesApi, subcontractsApi } from '../../../api/apiservice';
import { Badge, Button, Input, Modal, Select, LoadingScreen, formatINR } from '../../../components/ui';

function numberToIndianWords(num) {
  const n = Math.round(Number(num || 0));
  if (n === 0) return 'Rupees Zero Only';
  const a = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const twoDigits = (x) => (x < 20 ? a[x] : `${b[Math.floor(x / 10)]}${x % 10 ? ' ' + a[x % 10] : ''}`);
  const threeDigits = (x) => {
    const h = Math.floor(x / 100);
    const rem = x % 100;
    return `${h ? a[h] + ' Hundred' : ''}${h && rem ? ' ' : ''}${rem ? twoDigits(rem) : ''}`;
  };
  let str = '';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  if (crore) str += `${twoDigits(crore)} Crore `;
  if (lakh) str += `${twoDigits(lakh)} Lakh `;
  if (thousand) str += `${twoDigits(thousand)} Thousand `;
  if (rest) str += threeDigits(rest);
  return `Rupees ${str.trim()} Only`;
}

function fmtShortDate(iso) {
  if (!iso) return '';
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

export default function MaistrySlipPage() {
  const todayIso = new Date().toISOString().slice(0, 10);
  const weekAgoIso = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [sites, setSites] = useState([]);
  const [contractors, setContractors] = useState([]);
  const [savedSlips, setSavedSlips] = useState([]);
  const [registryOpen, setRegistryOpen] = useState(false);

  const [siteId, setSiteId] = useState('');
  const [subId, setSubId] = useState('');
  const [startDate, setStartDate] = useState(weekAgoIso);
  const [endDate, setEndDate] = useState(todayIso);

  const [slipColor, setSlipColor] = useState('white'); // 'white' | 'yellow'
  const [maistryComm, setMaistryComm] = useState(false);
  const [maistryPct, setMaistryPct] = useState(5);
  const [roundOff, setRoundOff] = useState(true);

  const [meta, setMeta] = useState({
    id: null,
    client_name: '',
    site_name: '',
    maistry_name: '',
    trade_name: '',
    ref_no: 'MST-001',
    logs_count: 0,
  });
  const [dates, setDates] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const loadSlips = async () => {
    const res = await maistrySlipsApi.list();
    setSavedSlips(res.data.slips || []);
  };

  useEffect(() => {
    Promise.all([sitesApi.list(), subcontractsApi.contractors.list(), maistrySlipsApi.list()]).then(
      ([sRes, cRes, mRes]) => {
        const sList = sRes.data.sites || [];
        const cList = cRes.data.contractors || [];
        setSites(sList);
        setContractors(cList);
        setSavedSlips(mRes.data.slips || []);
        if (sList.length) setSiteId(String(sList[0].id));
        if (cList.length) setSubId(String(cList[0].id));
      }
    );
  }, []);

  const fetchAggregated = async () => {
    if (!siteId || !subId) return;
    setLoading(true);
    setStatusMsg('');
    try {
      const res = await maistrySlipsApi.aggregate({
        site_id: siteId,
        subcontractor_id: subId,
        start_date: startDate,
        end_date: endDate,
      });
      const d = res.data;
      setDates(d.dates || []);
      setRows(d.rows || []);
      setMeta({
        id: null,
        client_name: d.client_name || '',
        site_name: d.site_name || '',
        maistry_name: d.maistry_name || '',
        trade_name: d.trade_name || '',
        ref_no: d.ref_no || 'MST-001',
        logs_count: d.logs_count || 0,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (siteId && subId) {
      fetchAggregated();
    }
  }, [siteId, subId, startDate, endDate]);

  const updateDayQty = (rowIdx, dateKey, val) => {
    setRows((prev) =>
      prev.map((r, i) =>
        i === rowIdx ? { ...r, days: { ...r.days, [dateKey]: Number(val || 0) } } : r
      )
    );
  };

  const updateRowField = (rowIdx, field, val) => {
    setRows((prev) => prev.map((r, i) => (i === rowIdx ? { ...r, [field]: val } : r)));
  };

  const addLineRow = (classification) => {
    const dayObj = {};
    dates.forEach((d) => { dayObj[d] = 0; });
    const labels = {
      manpower: 'New Labour Item',
      equipment: 'Equipment / Machine Rent',
      expense: 'Site Expense / Tea / Bus',
      others: 'Custom Item',
    };
    setRows((prev) => [
      ...prev,
      {
        description: labels[classification] || 'Custom Item',
        classification,
        rate: 0,
        days: dayObj,
      },
    ]);
  };

  const removeRow = (idx) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const totals = useMemo(() => {
    let subTotal = 0;
    const computedRows = rows.map((r) => {
      const qty = dates.reduce((s, d) => s + Number(r.days?.[d] || 0), 0);
      const amount = qty * Number(r.rate || 0);
      subTotal += amount;
      return { ...r, qty, amount };
    });
    const commAmount = maistryComm ? (subTotal * Number(maistryPct || 0)) / 100 : 0;
    let grand = subTotal + commAmount;
    if (roundOff) {
      grand = Math.round(grand / 10) * 10;
    }
    return { computedRows, subTotal, commAmount, grand };
  }, [rows, dates, maistryComm, maistryPct, roundOff]);

  const handleSaveSlip = async (approvalStatus = 'DRAFT') => {
    setSaving(true);
    setStatusMsg('');
    try {
      const res = await maistrySlipsApi.save({
        id: meta.id,
        site_id: Number(siteId),
        subcontractor_id: Number(subId),
        ref_no: meta.ref_no,
        client_name: meta.client_name,
        site_name: meta.site_name,
        maistry_name: meta.maistry_name,
        trade_name: meta.trade_name,
        start_date: startDate,
        end_date: endDate,
        rows,
        maistry_comm_pct: maistryComm ? Number(maistryPct) : 0,
        round_off: roundOff,
        total_amount: totals.grand,
        approval_status: approvalStatus,
      });
      setMeta((prev) => ({ ...prev, id: res.data.id }));
      await loadSlips();
      setStatusMsg(approvalStatus === 'SENT_FOR_APPROVAL' ? 'Sent for payment approval.' : 'Maistry slip saved.');
    } finally {
      setSaving(false);
    }
  };

  const loadSavedSlip = (slip) => {
    setSiteId(String(slip.site_id));
    setSubId(String(slip.subcontractor_id));
    setStartDate(slip.start_date);
    setEndDate(slip.end_date);
    setRows(slip.rows || []);
    setMeta({
      id: slip.id,
      client_name: slip.client_name,
      site_name: slip.site_name,
      maistry_name: slip.maistry_name,
      trade_name: slip.trade_name,
      ref_no: slip.ref_no,
      logs_count: 0,
    });
    setRegistryOpen(false);
  };

  const buildStandaloneSlipHtml = () => {
    const bg = slipColor === 'yellow' ? '#fef9c3' : '#ffffff';
    const dayHeaders = dates.map((d) => `<th>${fmtShortDate(d)}</th>`).join('');
    const bodyRows = totals.computedRows
      .map(
        (r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td class="particulars">${r.description}</td>
        <td>${Number(r.rate || 0)}</td>
        ${dates.map((d) => `<td>${Number(r.days?.[d] || 0) || '-'}</td>`).join('')}
        <td>${Number(r.qty.toFixed(2))}</td>
        <td><b>${Math.round(r.amount).toLocaleString('en-IN')}</b></td>
      </tr>`
      )
      .join('');

    const commRow = maistryComm
      ? `<tr><td>*</td><td class="particulars">Maistry Commission (${maistryPct}%)</td><td colspan="${dates.length + 2}"></td><td><b>${Math.round(totals.commAmount).toLocaleString('en-IN')}</b></td></tr>`
      : '';

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Labour Slip - ${meta.ref_no}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Lexend+Deca:wght@400;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  @page { size: A6 landscape; margin: 5mm; }
  html, body { margin: 0; padding: 0; background: #fff; color: #111; font-family: 'Lexend Deca', Arial, Helvetica, sans-serif; }
  .sheet { width: 138mm; min-height: 95mm; margin: 8px auto; padding: 2mm; background: ${bg}; color: #111; font-size: 7pt; border: 0.45mm solid #111; }
  .meta { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 1.5mm; }
  .meta td { border: 0.25mm solid #222; height: 6mm; padding: .8mm 1.7mm; font-size: 6.5pt; font-weight: 700; }
  .meta .label { width: 13%; } .meta .value { width: 37%; }
  .slip-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 6.2pt; }
  .slip-table th, .slip-table td { border: 0.22mm solid #222; padding: .7mm .5mm; height: 5.6mm; text-align: center; }
  .slip-table .no { width: 5%; } .slip-table .particulars { width: 20%; text-align: left; padding-left: 2mm; font-weight: 700; }
  .slip-table .rate { width: 9%; } .slip-table .day { width: 6%; } .slip-table .qty { width: 7%; } .slip-table .amount { width: 10%; }
  .total-row td { font-weight: 700; font-size: 6.8pt; }
  .total-label { text-align: right; padding-right: 3mm; }
  .words { border: .22mm solid #222; border-top: 0; padding: 1.5mm; font-size: 6.2pt; font-weight: 700; }
  .signatures { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8mm; padding: 6mm 3mm 0; text-align: center; font-size: 6.2pt; font-weight: 700; }
  .sign-line { border-top: .22mm solid #222; padding-top: 1.5mm; }
</style>
</head>
<body onload="window.print()">
<main class="sheet">
  <table class="meta">
    <tr><td class="label">CLIENT :</td><td class="value">${meta.client_name}</td><td class="label">DATE :</td><td class="value">${endDate}</td></tr>
    <tr><td class="label">SITE :</td><td class="value">${meta.site_name}</td><td class="label">TYPE :</td><td class="value">${meta.trade_name}</td></tr>
    <tr><td class="label">MAISTRY :</td><td class="value">${meta.maistry_name}</td><td class="label">REF NO :</td><td class="value">${meta.ref_no}</td></tr>
  </table>
  <table class="slip-table">
    <colgroup><col class="no"><col class="particulars"><col class="rate"><col class="day"><col class="day"><col class="day"><col class="day"><col class="day"><col class="day"><col class="day"><col class="qty"><col class="amount"></colgroup>
    <thead><tr><th>#</th><th class="particulars">DESCRIPTION</th><th>RATE (₹)</th>${dayHeaders}<th>QTY</th><th>AMOUNT</th></tr></thead>
    <tbody>
      ${bodyRows}
      ${commRow}
      <tr class="total-row"><td colspan="10" class="total-label">TOTAL AMOUNT :</td><td colspan="2">₹${Math.round(totals.grand).toLocaleString('en-IN')}</td></tr>
    </tbody>
  </table>
  <div class="words">AMOUNT IN WORDS : &nbsp; <em>${numberToIndianWords(totals.grand)}</em></div>
  <div class="signatures"><div class="sign-line">ENGINEER</div><div class="sign-line">SUPERVISOR</div><div class="sign-line">RECEIVER</div></div>
</main>
</body>
</html>`;
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=900,height=650');
    if (!win) return;
    win.document.open();
    win.document.write(buildStandaloneSlipHtml());
    win.document.close();
  };

  const loadLexendFontBase64 = async (path) => {
    const res = await fetch(path);
    const buf = await res.arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  };

  const handleDownloadPdf = async () => {
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a6' });
    let pdfFont = 'helvetica';
    try {
      const [regB64, boldB64] = await Promise.all([
        loadLexendFontBase64('/fonts/LexendDeca-Regular.ttf'),
        loadLexendFontBase64('/fonts/LexendDeca-Bold.ttf'),
      ]);
      doc.addFileToVFS('LexendDeca-Regular.ttf', regB64);
      doc.addFont('LexendDeca-Regular.ttf', 'LexendDeca', 'normal');
      doc.addFileToVFS('LexendDeca-Bold.ttf', boldB64);
      doc.addFont('LexendDeca-Bold.ttf', 'LexendDeca', 'bold');
      pdfFont = 'LexendDeca';
    } catch {
      pdfFont = 'helvetica';
    }
    doc.setFont(pdfFont, 'normal');

    const pageW = doc.internal.pageSize.getWidth(); // 148mm
    const pageH = doc.internal.pageSize.getHeight(); // 105mm
    const margin = 5;
    const contentW = pageW - margin * 2;

    if (slipColor === 'yellow') {
      doc.setFillColor(255, 251, 235);
      doc.rect(margin, margin, contentW, pageH - margin * 2, 'F');
    }

    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.4);
    doc.rect(margin, margin, contentW, pageH - margin * 2);

    // Meta Header Table
    autoTable(doc, {
      startY: margin + 1.5,
      margin: { left: margin + 1.5, right: margin + 1.5 },
      tableWidth: contentW - 3,
      theme: 'grid',
      styles: {
        font: pdfFont,
        fontSize: 6.2,
        fontStyle: 'bold',
        textColor: [17, 17, 17],
        lineColor: [34, 34, 34],
        lineWidth: 0.2,
        cellPadding: { top: 1, right: 1.5, bottom: 1, left: 1.5 },
        fillColor: slipColor === 'yellow' ? [255, 251, 235] : [255, 255, 255],
      },
      columnStyles: {
        0: { cellWidth: contentW * 0.13 },
        1: { cellWidth: contentW * 0.36 },
        2: { cellWidth: contentW * 0.13 },
        3: { cellWidth: contentW * 0.35 },
      },
      body: [
        ['CLIENT :', meta.client_name || '-', 'DATE :', endDate || '-'],
        ['SITE :', meta.site_name || '-', 'TYPE :', meta.trade_name || '-'],
        ['MAISTRY :', meta.maistry_name || '-', 'REF NO :', meta.ref_no || '-'],
      ],
    });

    // Main Slip Table
    const headRow = ['#', 'DESCRIPTION', 'RATE (Rs.)', ...dates.map(fmtShortDate), 'QTY', 'AMOUNT'];
    const bodyRows = totals.computedRows.map((r, i) => [
      String(i + 1),
      r.description || '',
      String(Number(r.rate || 0)),
      ...dates.map((d) => String(Number(r.days?.[d] || 0) || '-')),
      String(Number(r.qty.toFixed(2))),
      Math.round(r.amount).toLocaleString('en-IN'),
    ]);

    if (maistryComm) {
      bodyRows.push([
        '*',
        `Maistry Commission (${maistryPct}%)`,
        ...Array(dates.length + 2).fill(''),
        Math.round(totals.commAmount).toLocaleString('en-IN'),
      ]);
    }

    const totalColSpan = 3 + dates.length;
    bodyRows.push([
      { content: 'TOTAL AMOUNT :', colSpan: totalColSpan, styles: { halign: 'right', fontStyle: 'bold' } },
      { content: `Rs. ${Math.round(totals.grand).toLocaleString('en-IN')}`, colSpan: 2, styles: { halign: 'center', fontStyle: 'bold' } },
    ]);

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 1.5,
      margin: { left: margin + 1.5, right: margin + 1.5 },
      tableWidth: contentW - 3,
      theme: 'grid',
      head: [headRow],
      body: bodyRows,
      styles: {
        font: pdfFont,
        fontSize: 5.8,
        textColor: [17, 17, 17],
        lineColor: [34, 34, 34],
        lineWidth: 0.2,
        halign: 'center',
        valign: 'middle',
        cellPadding: { top: 0.9, right: 0.7, bottom: 0.9, left: 0.7 },
        fillColor: slipColor === 'yellow' ? [255, 251, 235] : [255, 255, 255],
      },
      headStyles: {
        font: pdfFont,
        fontStyle: 'bold',
        fillColor: slipColor === 'yellow' ? [254, 243, 199] : [241, 245, 249],
        textColor: [17, 17, 17],
      },
      columnStyles: {
        0: { cellWidth: 6 },
        1: { cellWidth: 28, halign: 'left', fontStyle: 'bold' },
        2: { cellWidth: 12 },
      },
    });

    const afterTableY = doc.lastAutoTable.finalY;
    doc.setFont(pdfFont, 'bold');
    doc.setFontSize(6);
    doc.setDrawColor(34, 34, 34);
    doc.setLineWidth(0.2);
    doc.rect(margin + 1.5, afterTableY, contentW - 3, 5.5);
    doc.text(`AMOUNT IN WORDS : ${numberToIndianWords(totals.grand)}`, margin + 3, afterTableY + 3.8);

    const signY = Math.min(pageH - margin - 4, afterTableY + 13);
    const sigLabels = ['ENGINEER', 'SUPERVISOR', 'RECEIVER'];
    const segW = (contentW - 12) / 3;
    doc.setFontSize(6);
    sigLabels.forEach((lbl, idx) => {
      const x1 = margin + 4 + idx * (segW + 2);
      const x2 = x1 + segW;
      doc.line(x1, signY - 3, x2, signY - 3);
      doc.text(lbl, (x1 + x2) / 2, signY, { align: 'center' });
    });

    doc.save(`${meta.ref_no || 'maistry_slip'}_A6.pdf`);
  };

  const handleDownloadExcel = () => {
    const headers = ['#', 'Description', 'Rate', ...dates.map(fmtShortDate), 'Qty', 'Amount'];
    const csvRows = [
      [`CLIENT: ${meta.client_name}`, `SITE: ${meta.site_name}`, `MAISTRY: ${meta.maistry_name}`, `REF: ${meta.ref_no}`],
      headers,
      ...totals.computedRows.map((r, i) => [
        i + 1,
        `"${r.description}"`,
        r.rate,
        ...dates.map((d) => r.days?.[d] || 0),
        r.qty,
        r.amount,
      ]),
      ['', 'TOTAL AMOUNT', '', ...dates.map(() => ''), '', totals.grand],
    ];
    const csv = csvRows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${meta.ref_no}_weekly_slip.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-5 sm:py-4 space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900">Maistry Slip</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setRegistryOpen(true)}>
            <FolderOpen className="h-3.5 w-3.5" /> Slips Registry ({savedSlips.length})
          </Button>

          <Button size="sm" variant="primary" onClick={() => handleSaveSlip('DRAFT')} disabled={saving}>
            <Save className="h-3.5 w-3.5" /> Save Slip
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleSaveSlip('SENT_FOR_APPROVAL')} disabled={saving}>
            <Send className="h-3.5 w-3.5 text-blue-600" /> Send for Approval
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDownloadPdf}>
            <FileText className="h-3.5 w-3.5 text-rose-600" /> Download A6 PDF
          </Button>
          <Button size="sm" variant="secondary" onClick={handlePrint}>
            <Printer className="h-3.5 w-3.5" /> Print
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDownloadExcel}>
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" /> Excel (.csv)
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {/* 4-Column Filter & Add Line Bar */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-2xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">1. Select Site</label>
            <Select value={siteId} onChange={(e) => setSiteId(e.target.value)} className="h-9 text-xs">
              {sites.map((s) => (
                <option key={s.id} value={s.id}>{s.site_name}</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">2. Select Maistry / Subcontractor</label>
            <Select value={subId} onChange={(e) => setSubId(e.target.value)} className="h-9 text-xs">
              {contractors.map((c) => (
                <option key={c.id} value={c.id}>{c.contractor_name} ({c.contractor_type_name})</option>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">3. Start Date</label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 text-xs" />
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">4. End Date</label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 text-xs" />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500">Add Line:</span>
            <button onClick={() => addLineRow('manpower')} className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100">
              <Plus className="inline h-3 w-3" /> Labour Row
            </button>
            <button onClick={() => addLineRow('equipment')} className="rounded-lg bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100">
              <Plus className="inline h-3 w-3" /> Equipment / Rent
            </button>
            <button onClick={() => addLineRow('expense')} className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">
              <Plus className="inline h-3 w-3" /> Expense Row
            </button>
            <div className="ml-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-700">
              <label className="inline-flex items-center gap-1 cursor-pointer">
                <input type="checkbox" checked={maistryComm} onChange={(e) => setMaistryComm(e.target.checked)} className="accent-blue-600" />
                <span>Maistry</span>
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={maistryPct}
                onChange={(e) => {
                  setMaistryPct(e.target.value);
                  if (!maistryComm && Number(e.target.value) > 0) setMaistryComm(true);
                }}
                className="h-6 w-12 rounded border border-slate-200 bg-white px-1 text-center text-[11px] font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                aria-label="Maistry commission percentage"
              />
              <span>%</span>
            </div>
            <label className="ml-2 inline-flex items-center gap-1 text-[11px] font-medium text-slate-700 cursor-pointer">
              <input type="checkbox" checked={roundOff} onChange={(e) => setRoundOff(e.target.checked)} className="accent-blue-600" />
              Round Off (10s)
            </label>
            <button
              onClick={fetchAggregated}
              className="ml-2 inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <RefreshCw className="h-3 w-3" /> Reload
            </button>
          </div>
        </div>
      </div>

      {/* Live Printable A6 Slip Preview (Matches civil_labour_slip_A6.html) */}
      <div className="overflow-x-auto pb-4">
        <div
          className={`mx-auto min-w-[720px] max-w-[920px] border-2 border-slate-900 p-3 shadow-md transition-colors ${
            slipColor === 'yellow' ? 'bg-amber-50' : 'bg-white'
          }`}
        >
          {/* Meta Header Table */}
          <table className="w-full border-collapse text-[11px] mb-2">
            <tbody>
              <tr>
                <td className="border border-slate-800 px-2 py-1 font-bold w-24">CLIENT :</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">
                  <input
                    value={meta.client_name}
                    onChange={(e) => setMeta({ ...meta, client_name: e.target.value })}
                    className="w-full bg-transparent font-bold focus:outline-none"
                  />
                </td>
                <td className="border border-slate-800 px-2 py-1 font-bold w-24">DATE :</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">{endDate}</td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-2 py-1 font-bold">SITE :</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">{meta.site_name}</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">TYPE :</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">{meta.trade_name}</td>
              </tr>
              <tr>
                <td className="border border-slate-800 px-2 py-1 font-bold">MAISTRY :</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">{meta.maistry_name}</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">REF NO :</td>
                <td className="border border-slate-800 px-2 py-1 font-bold">
                  <input
                    value={meta.ref_no}
                    onChange={(e) => setMeta({ ...meta, ref_no: e.target.value })}
                    className="w-full bg-transparent font-bold focus:outline-none"
                  />
                </td>
              </tr>
            </tbody>
          </table>

          {/* 7-Day Particulars Table */}
          <table className="w-full border-collapse text-[11px]">
            <thead>
              <tr className="bg-slate-100/80">
                <th className="border border-slate-800 px-1.5 py-1.5 w-8">#</th>
                <th className="border border-slate-800 px-2 py-1.5 text-left w-36 max-w-[140px]">DESCRIPTION</th>
                <th className="border border-slate-800 px-1.5 py-1.5 w-16">RATE (₹)</th>
                {dates.map((d) => (
                  <th key={d} className="border border-slate-800 px-1 py-1.5 w-12">{fmtShortDate(d)}</th>
                ))}
                <th className="border border-slate-800 px-1.5 py-1.5 w-14">Qty</th>
                <th className="border border-slate-800 px-2 py-1.5 w-20 text-right">Amount</th>
                <th className="border border-slate-800 px-1 py-1.5 w-8"></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={dates.length + 6} className="border border-slate-800">
                    <LoadingScreen compact message="Loading logs from database..." />
                  </td>
                </tr>
              ) : (
                totals.computedRows.map((r, rIdx) => (
                  <tr key={rIdx}>
                    <td className="border border-slate-800 px-1.5 py-1 text-center">{rIdx + 1}</td>
                    <td className="border border-slate-800 px-2 py-1 font-semibold w-36 max-w-[140px]">
                      <input
                        value={r.description}
                        onChange={(e) => updateRowField(rIdx, 'description', e.target.value)}
                        className="w-full bg-transparent font-semibold focus:outline-none truncate"
                      />
                    </td>
                    <td className="border border-slate-800 px-1 py-1 text-center">
                      <input
                        type="number"
                        value={r.rate}
                        onChange={(e) => updateRowField(rIdx, 'rate', e.target.value)}
                        className="w-14 bg-transparent text-center font-semibold focus:outline-none"
                      />
                    </td>
                    {dates.map((d) => (
                      <td key={d} className="border border-slate-800 px-0.5 py-1 text-center">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          placeholder="-"
                          value={r.days?.[d] ? r.days[d] : ''}
                          onChange={(e) => updateDayQty(rIdx, d, e.target.value)}
                          className="w-10 bg-transparent text-center placeholder:text-slate-300 focus:outline-none"
                        />
                      </td>
                    ))}
                    <td className="border border-slate-800 px-1.5 py-1 text-center font-bold">
                      {Number(r.qty.toFixed(2))}
                    </td>
                    <td className="border border-slate-800 px-2 py-1 text-right font-bold">
                      {Math.round(r.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="border border-slate-800 px-1 py-1 text-center">
                      <button onClick={() => removeRow(rIdx)} className="text-rose-500 hover:text-rose-700" title="Remove">
                        <Trash2 className="h-3 w-3 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}

              {maistryComm && (
                <tr>
                  <td className="border border-slate-800 px-1.5 py-1 text-center">*</td>
                  <td colSpan={dates.length + 3} className="border border-slate-800 px-2 py-1 font-semibold">
                    Maistry Commission ({maistryPct}%)
                  </td>
                  <td className="border border-slate-800 px-2 py-1 text-right font-bold">
                    {Math.round(totals.commAmount).toLocaleString('en-IN')}
                  </td>
                  <td className="border border-slate-800"></td>
                </tr>
              )}

              <tr className="bg-slate-50/70">
                <td colSpan={dates.length + 4} className="border border-slate-800 px-3 py-1.5 text-right font-bold">
                  TOTAL AMOUNT :
                </td>
                <td colSpan={2} className="border border-slate-800 px-2 py-1.5 text-right text-sm font-bold">
                  {formatINR(totals.grand)}
                </td>
              </tr>
            </tbody>
          </table>

          <div className="border border-t-0 border-slate-800 px-2.5 py-1.5 text-[11px] font-bold">
            AMOUNT IN WORDS : &nbsp; <em className="font-semibold">{numberToIndianWords(totals.grand)}</em>
          </div>

          <div className="grid grid-cols-3 gap-8 px-4 pt-8 pb-1 text-center text-[11px] font-bold">
            <div className="border-t border-slate-800 pt-1">ENGINEER</div>
            <div className="border-t border-slate-800 pt-1">SUPERVISOR</div>
            <div className="border-t border-slate-800 pt-1">RECEIVER</div>
          </div>
        </div>
      </div>

      {/* Slips Registry Modal */}
      <Modal isOpen={registryOpen} onClose={() => setRegistryOpen(false)} title="Saved Maistry Slips Registry" maxWidth="max-w-3xl">
        <div className="space-y-2 text-xs">
          {savedSlips.length === 0 ? (
            <p className="py-8 text-center text-slate-400">No saved slips yet.</p>
          ) : (
            savedSlips.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div>
                  <span className="font-mono font-semibold text-blue-600">{s.ref_no}</span>
                  <p className="font-semibold text-slate-900">{s.maistry_name} — {s.site_name}</p>
                  <p className="text-[11px] text-slate-500">{s.start_date} to {s.end_date}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={s.approval_status === 'SENT_FOR_APPROVAL' ? 'success' : 'neutral'}>
                    {s.approval_status}
                  </Badge>
                  <strong className="text-sm">{formatINR(s.total_amount)}</strong>
                  <Button size="sm" variant="secondary" onClick={() => loadSavedSlip(s)}>Open</Button>
                  <button
                    onClick={async () => {
                      await maistrySlipsApi.remove(s.id);
                      await loadSlips();
                    }}
                    className="rounded p-1.5 text-rose-500 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
