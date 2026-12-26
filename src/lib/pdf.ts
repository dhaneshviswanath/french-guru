import { jsPDF } from 'jspdf';
import { formatMoney, type PaymentItem } from '../types.ts';

export function downloadInvoicePdf(payment: PaymentItem, studentName: string, studentEmail: string): void {
  const doc = new jsPDF();

  doc.setFillColor(30, 58, 138);
  doc.rect(0, 0, 210, 36, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.text('French Guru', 20, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Official Tuition Payment Receipt', 20, 29);
  doc.text(`Invoice #${payment.invoiceNumber}`, 190, 22, { align: 'right' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Billed To', 20, 54);
  doc.text('Receipt Details', 120, 54);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  doc.text(studentName || payment.userName || 'Student', 20, 62);
  doc.text(studentEmail || payment.userEmail || '', 20, 68);

  const dateStr = new Date(payment.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  doc.text(`Date: ${dateStr}`, 120, 62);
  doc.text(`Status: ${payment.status.toUpperCase()}`, 120, 68);
  doc.text(`Method: ${payment.paymentMethod.toUpperCase()} (${payment.provider})`, 120, 74);
  doc.text(`Ref: ${payment.providerRef}`, 120, 80);

  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.rect(20, 96, 170, 12, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Course & Enrollment Plan', 25, 104);
  doc.text('Amount', 185, 104, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.text(
    `${payment.courseTitle ?? 'French Tuition Course'} — ${payment.planType === 'full_course' ? 'Full Course Access' : 'Monthly Subscription'}`,
    25,
    120,
  );
  doc.text(formatMoney(payment.amountCents, payment.currency), 185, 120, { align: 'right' });

  doc.line(20, 134, 190, 134);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Total Paid', 125, 146);
  doc.setTextColor(30, 58, 138);
  doc.text(formatMoney(payment.amountCents, payment.currency), 185, 146, { align: 'right' });

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Thank you for learning with French Guru. Course materials are unlocked immediately in your Learning Hub.', 20, 175);
  doc.text('Questions? Contact admissions@frenchguru.edu', 20, 182);

  doc.save(`${payment.invoiceNumber}-French-Guru-Receipt.pdf`);
}

export function downloadCertificatePdf(
  studentName: string,
  courseTitle: string,
  levelCode: string,
  completionDate?: string,
): void {
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, 297, 210, 'F');

  doc.setDrawColor(30, 58, 138);
  doc.setLineWidth(2);
  doc.rect(12, 12, 273, 186);

  doc.setDrawColor(239, 68, 68);
  doc.setLineWidth(0.5);
  doc.rect(16, 16, 265, 178);

  doc.setTextColor(30, 58, 138);
  doc.setFont('times', 'bold');
  doc.setFontSize(16);
  doc.text('FRENCH GURU', 148.5, 42, { align: 'center' });

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('CERTIFICATE OF COMPLETION', 148.5, 54, { align: 'center' });

  doc.setTextColor(15, 23, 42);
  doc.setFont('times', 'italic');
  doc.setFontSize(14);
  doc.text('This certifies that', 148.5, 76, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.setTextColor(30, 58, 138);
  doc.text(studentName || 'French Guru Learner', 148.5, 96, { align: 'center' });

  doc.setDrawColor(203, 213, 225);
  doc.line(80, 102, 217, 102);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(13);
  doc.setTextColor(51, 65, 85);
  doc.text('has successfully completed the structured curriculum for', 148.5, 118, { align: 'center' });

  doc.setFont('times', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text(`${courseTitle} (${levelCode})`, 148.5, 134, { align: 'center' });

  const dateText =
    completionDate ||
    new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Issued on ${dateText}`, 68, 168, { align: 'center' });
  doc.line(40, 160, 96, 160);

  doc.text('Claire Dubois, Lead Instructor', 229, 168, { align: 'center' });
  doc.line(195, 160, 263, 160);

  doc.setTextColor(239, 68, 68);
  doc.setFont('times', 'italic');
  doc.setFontSize(11);
  doc.text('Félicitations !', 148.5, 180, { align: 'center' });

  const safeSlug = courseTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  doc.save(`French-Guru-Certificate-${safeSlug}.pdf`);
}
